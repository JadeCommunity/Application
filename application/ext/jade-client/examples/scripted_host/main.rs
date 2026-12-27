//! A host for the tests: the host of the `jade` command, with the scripted agent of Host in place of the default plugins,
//! and with sessions in each state.
//!
//! It takes the arguments that the application gives `jade`, so `JADE_HOST_PROGRAM` can name it. The first start in a
//! state directory adds the projects and the sessions. Settling the last active session takes the host away, and a draft
//! with the text [`CALL`] brings it back, so a test without a hand on the process says when it goes and when it comes
//! back. A draft with the text [`CRASH`] kills it, once in a state directory, and one with [`CRASH_ALWAYS`] each time that
//! it runs. The host ends when its state directory goes, and a test that fails leaves none behind.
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
use jade_host::changes::Changes;
use jade_host::changes::ChangesOptions;
use jade_host::changes::add_changes_methods;
use jade_host::configuration::EnvironmentChanges;
use jade_host::environment::CaptureOptions;
use jade_host::environment::HostEnvironment;
use jade_host::files::FileSearch;
use jade_host::files::add_file_methods;
use jade_host::plugin_switch::PluginSwitches;
use jade_host::plugin_switch::add_plugin_methods;
use jade_host::project::Projects;
use jade_host::project::add_project_methods;
use jade_host::session_store::DATABASE_FILE_NAME;
use jade_host::session_store::SessionStore;
use jade_host::settings::AllSettings;
use jade_host::settings::HostSettings;
use jade_host::settings::add_setting_methods;
use jade_host::socket::Router;
use jade_host::socket::Server;
use jade_host::socket::UnixSocketListener;
use jade_host::state::HostLock;
use jade_host::state::StateDirectory;
use jade_host::status::StatusSources;
use jade_host::status::add_host_status;
use jade_host::status::host_status;
use jade_protocol::HOST_SETTINGS;
use std::env;
use std::error::Error;
use std::fs;
use std::io;
use std::path::Path;
use std::path::PathBuf;
use std::process;
use std::process::Command;
use std::sync::Arc;
use std::time::Duration;
use tokio::select;
use tokio::signal::unix::Signal;
use tokio::signal::unix::SignalKind;
use tokio::signal::unix::signal;
use tokio::sync::Mutex;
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

/// The text of a draft that kills the host, the first time that one runs after it.
const CRASH: &str = "Crash once";

/// The text of a draft that kills each host that runs.
const CRASH_ALWAYS: &str = "Crash each time";

/// The file that says that [`CRASH`] had its effect.
const CRASHED_FILE_NAME: &str = "crashed";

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
	let store = Arc::new(SessionStore::open(&state.data().join(DATABASE_FILE_NAME))?);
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

	let settings = AllSettings::new(
		Arc::clone(&plugins),
		configuration.plugins,
		Arc::clone(&host_settings),
		Arc::clone(&store),
		statuses.clone(),
	);

	// No agent here runs `jade mcp`. The samples start a session with the secret that this gives an agent.
	let access = Some(AgentAccess { program: env::current_exe()?, socket: listener.path().to_owned() });

	let sessions = Sessions::new(
		AgentRuntime { plugins: Arc::clone(&plugins), environment, statuses: statuses.clone(), access },
		state.session_folders()?,
		SessionOptions::default(),
		host_settings,
		Arc::clone(&store),
	)?;

	let files = FileSearch::new(sessions.clone(), Arc::clone(&store));
	let changes = Changes::new(Arc::clone(&plugins), sessions.clone(), store, ChangesOptions::default());

	let switches = Arc::new(PluginSwitches {
		plugins: Arc::clone(&plugins),
		settings: Arc::clone(&settings),
		sessions: sessions.clone(),
		statuses: statuses.clone(),
		changes: changes.clone(),
		changing: Mutex::default(),
	});

	let work = sessions.clone();
	let router = add_host_status(Router::new(), status, plugins, move || return work.work());
	let router = add_changes_methods(add_plugin_methods(router, &switches), &changes);
	let router = add_file_methods(router, &files);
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
		error = crash_when_told(folder) => Err(error.into()),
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

/// Waits until a draft in the state directory calls the host.
async fn until_called(folder: &Path) {
	while !has_draft(folder, CALL) {
		sleep(FOLDER_CHECK).await;
	}
}

/// Kills this process once a draft says so, as nothing in it can prevent. Returns only when that did not work.
async fn crash_when_told(folder: &Path) -> io::Error {
	let crashed = folder.join(CRASHED_FILE_NAME);

	while !has_draft(folder, CRASH_ALWAYS) && (crashed.exists() || !has_draft(folder, CRASH)) {
		sleep(FOLDER_CHECK).await;
	}

	let killed = fs::write(crashed, "").and_then(|()| {
		return Command::new("kill").args(["-9", &process::id().to_string()]).status();
	});

	return killed.map_or_else(|error| return error, |status| return io::Error::other(status.to_string()));
}

/// Whether a draft in the state directory has `text`. Without a data directory, as in a test, the drafts are there.
fn has_draft(folder: &Path, text: &str) -> bool {
	return has_text(&folder.join("drafts"), text);
}

/// Whether `path`, or a file somewhere in it, has `text`. A file can go while this looks, and an image is no text: neither
/// has it.
fn has_text(path: &Path, text: &str) -> bool {
	if let Ok(entries) = fs::read_dir(path) {
		return entries.flatten().any(|entry| return has_text(&entry.path(), text));
	}

	return fs::read_to_string(path).is_ok_and(|written| return written.contains(text));
}

/// The environment of this process. The one of the person's login shell takes longer, and the scripted agent needs none
/// of it.
fn environment() -> HostEnvironment {
	let options = CaptureOptions { shell: Some(PathBuf::from("/nonexistent/shell")), ..CaptureOptions::default() };

	return HostEnvironment::capture(&options, &EnvironmentChanges::default());
}
