//! A host for the tests: the host of the `jade` command, with the scripted agent of Host in place of the default plugins,
//! and with sessions in each state.
//!
//! It takes the arguments that the application gives `jade`, so `JADE_HOST_PROGRAM` can name it. The first start in a
//! state directory adds the projects and the sessions. Settling the last active session takes the host away, and a draft
//! with the text [`CALL`] brings it back, so a test without a hand on the process says when it goes and when it comes
//! back. The host ends when its state directory goes, and a test that fails leaves none behind.
//!
//! `devenv tasks run application:scripted-host` builds it with the plugin and the agent, which come from the same revision
//! of Host as `jade-protocol`.

use jade_host::agent::AgentAccess;
use jade_host::agent::AgentRuntime;
use jade_host::agent::ListingOptions;
use jade_host::agent::SessionOptions;
use jade_host::agent::Sessions;
use jade_host::agent::add_session_methods;
use jade_host::agent_status::AgentStatuses;
use jade_host::agent_status::add_agent_methods;
use jade_host::configuration::EnvironmentChanges;
use jade_host::environment::CaptureOptions;
use jade_host::environment::HostEnvironment;
use jade_host::project::Projects;
use jade_host::project::add_project_methods;
use jade_host::session_store::DATABASE_FILE_NAME;
use jade_host::session_store::SessionStore;
use jade_host::settings::HostSettings;
use jade_host::settings::ProfileSettings;
use jade_host::settings::add_setting_methods;
use jade_host::socket::Router;
use jade_host::socket::Server;
use jade_host::socket::UnixSocketListener;
use jade_host::state::DEFAULT_PROFILE;
use jade_host::state::HostLock;
use jade_host::state::StateDirectory;
use jade_host::status::StatusSources;
use jade_host::status::add_host_status;
use jade_host::status::host_status;
use jade_protocol::HOST_SETTINGS;
use std::env;
use std::error::Error;
use std::fs;
use std::path::Path;
use std::path::PathBuf;
use std::sync::Arc;
use std::time::Duration;
use tokio::select;
use tokio::signal::unix::Signal;
use tokio::signal::unix::SignalKind;
use tokio::signal::unix::signal;
use tokio::time::sleep;

mod plugin;
mod samples;

/// What stops the program. It crosses an `await`, so it can go to another thread.
pub type Failure = Box<dyn Error + Send + Sync>;

/// How often the host looks whether its state directory is still there, and whether a draft in it calls the host.
const FOLDER_CHECK: Duration = Duration::from_millis(500);

/// The text of a draft that brings the host back. A test cannot write files, but `jade-client` keeps the drafts on the disk
/// also while the host is away.
const CALL: &str = "Come back";

const USAGE: &str = "usage: scripted_host serve --state-directory <folder>";

/// Why the host stopped serving.
enum Ending {
	/// A signal asked for it, or the state directory went.
	Stop,

	/// The person settled the last active session.
	Restart,
}

#[tokio::main(flavor = "current_thread")]
async fn main() -> Result<(), Failure> {
	let mut terminate = signal(SignalKind::terminate())?;
	let folder = state_directory()?;
	let _lock = HostLock::acquire(&folder)?;

	while matches!(serve(&folder, &mut terminate).await?, Ending::Restart) {
		select! {
			_ = terminate.recv() => break,

			// The test ended meanwhile, and another round would make the folder again.
			() = until_removed(&folder) => break,
			() = until_called(&folder) => {}
		}
	}

	return Ok(());
}

/// Runs one host in `folder`, as `jade serve` does.
async fn serve(folder: &Path, terminate: &mut Signal) -> Result<Ending, Failure> {
	let environment = environment();
	let state = StateDirectory::open(folder)?;
	let store = Arc::new(SessionStore::open(&state.profile(DEFAULT_PROFILE).join(DATABASE_FILE_NAME))?);
	let configuration = plugin::configuration()?;
	let plugins = Arc::new(plugin::load(folder, &environment, &configuration, &store.settings()?)?);
	let listener = UnixSocketListener::bind_in(&state)?;

	let status = host_status(&StatusSources {
		version: env!("CARGO_PKG_VERSION"),
		state_directory: &state,
		socket: listener.path(),
		plugins: &plugins,
		environment: &environment,
	});

	let environment = Arc::new(environment);
	let is_new = store.projects()?.is_empty();

	if is_new {
		samples::add_projects(&store, &folder.join("projects"))?;
	}

	let projects = Projects::new(Arc::clone(&store));
	let listing = ListingOptions::new(state.listing());
	let statuses = AgentStatuses::detect(Arc::clone(&plugins), Arc::clone(&environment), listing).await;

	let host_settings = HostSettings::new(&configuration.sessions, &store.plugin_settings(HOST_SETTINGS)?);

	let settings = ProfileSettings::new(
		Arc::clone(&plugins),
		configuration.plugins,
		Arc::clone(&host_settings),
		Arc::clone(&store),
		statuses.clone(),
	);

	// No agent here runs `jade mcp`. The samples start a session with the secret that this gives an agent.
	let access = Some(AgentAccess { program: env::current_exe()?, socket: listener.path().to_owned() });

	let sessions = Sessions::new(
		AgentRuntime { plugins, environment, statuses: statuses.clone(), access },
		state.session_folders(DEFAULT_PROFILE)?,
		SessionOptions::default(),
		host_settings,
		store,
	)?;

	let work = sessions.clone();
	let router = add_host_status(Router::new(), status, move || return work.work());
	let router = add_session_methods(add_agent_methods(router, &statuses), &sessions);
	let router = add_setting_methods(add_project_methods(router, &projects, &sessions), &settings);
	let server = Server::new(router);

	let samples = async {
		bring_sessions(folder, is_new).await?;

		return samples::until_none_active(folder).await;
	};

	let ending = select! {
		_ = terminate.recv() => Ok(Ending::Stop),
		() = until_removed(folder) => Ok(Ending::Stop),
		result = samples => result.map(|()| return Ending::Restart),
		result = samples::answer_elsewhere(folder) => result.map(|()| return Ending::Stop),
		result = server.serve(listener) => result.map(|()| return Ending::Stop).map_err(Into::into),
	};

	// The agents never outlive the host (D-0042).
	sessions.shutdown().await;

	return ending;
}

/// Starts the samples on a new host, and otherwise waits for the sessions from before.
async fn bring_sessions(folder: &Path, is_new: bool) -> Result<(), Failure> {
	if is_new {
		return samples::start_sessions(folder).await;
	}

	return samples::until_one_active(folder).await;
}

fn state_directory() -> Result<PathBuf, &'static str> {
	let mut arguments = env::args_os().skip(1);

	if arguments.next().as_deref() != Some("serve".as_ref())
		|| arguments.next().as_deref() != Some("--state-directory".as_ref())
	{
		return Err(USAGE);
	}

	return arguments.next().map(PathBuf::from).ok_or(USAGE);
}

/// Waits until the state directory is gone, as when the test that made it ended.
async fn until_removed(folder: &Path) {
	while folder.exists() {
		sleep(FOLDER_CHECK).await;
	}
}

/// Waits until a draft in the state directory calls the host. Without a data directory, as in a test, the drafts are there.
async fn until_called(folder: &Path) {
	let drafts = folder.join("drafts");

	while !has_call(&drafts) {
		sleep(FOLDER_CHECK).await;
	}
}

/// Whether `path`, or a file somewhere in it, has the text of the call. A file can go while this looks, and an image is no
/// text: neither calls.
fn has_call(path: &Path) -> bool {
	if let Ok(entries) = fs::read_dir(path) {
		return entries.flatten().any(|entry| return has_call(&entry.path()));
	}

	return fs::read_to_string(path).is_ok_and(|text| return text.contains(CALL));
}

/// The environment of this process. The one of the person's login shell takes longer, and the scripted agent needs none
/// of it.
fn environment() -> HostEnvironment {
	let options = CaptureOptions { shell: Some(PathBuf::from("/nonexistent/shell")), ..CaptureOptions::default() };

	return HostEnvironment::capture(&options, &EnvironmentChanges::default());
}
