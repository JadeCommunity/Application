//! The scenarios of T-0104 on this computer: the application starts a real host as a process, follows its lists, and sees it
//! go and come back. The host is `examples/scripted_host`, which `devenv tasks run application:scripted-host` builds.

use jade_client::Backoff;
use jade_client::Client;
use jade_client::ClientConfiguration;
use jade_client::Listing;
use jade_client::Status;
use jade_client::interface::AskSummary;
use jade_client::interface::SessionSummary;
use jade_client::local_host::HostProcess;
use jade_client::local_host::LocalHost;
use jade_client::local_host::LocalHostState;
use jade_host::state::DEFAULT_PROFILE;
use jade_protocol::AgentIdentifier;
use jade_protocol::Project;
use jade_protocol::Session;
use jade_protocol::SessionCreateParameters;
use jade_protocol::SessionIdentifier;
use jade_protocol::SessionState;
use jade_protocol::location::host_log_path_in;
use jade_protocol::location::socket_path_in;
use jade_protocol::method::SessionCreate;
use jade_protocol::method::SessionParameters;
use jade_protocol::method::SessionSettle;
use std::error::Error;
use std::fs;
use std::io;
use std::path::Path;
use std::path::PathBuf;
use std::process::Command;
use std::process::Stdio;
use std::time::Duration;
use tempfile::TempDir;
use tokio::net::UnixStream;
use tokio::sync::watch;
use tokio::time::sleep;
use tokio::time::timeout;

type TestResult = Result<(), Box<dyn Error>>;

/// A debug host compiles the plugin when it starts. A test that waits must not hang the run.
const PATIENCE: Duration = Duration::from_secs(60);

const BACKOFF: Backoff = Backoff { initial: Duration::from_millis(20), maximum: Duration::from_millis(200) };

/// A state directory of its own. The host ends when the folder goes, at the end of the test.
struct Computer {
	directory: TempDir,
}

impl Computer {
	fn new() -> Result<Self, Box<dyn Error>> {
		// The path of the socket stays under the 104 bytes of macOS.
		let directory = tempfile::Builder::new().prefix("ja").tempdir_in("/tmp")?;

		return Ok(Self { directory });
	}

	fn state_directory(&self) -> PathBuf {
		return self.directory.path().join("state");
	}

	/// What the application does when it opens.
	fn open_application(&self) -> Application {
		let state_directory = self.state_directory();
		let mut configuration = ClientConfiguration::in_state_directory(&state_directory);
		configuration.backoff = BACKOFF;

		let host = LocalHost::start(configuration, HostProcess::new(Some(scripted_host()), state_directory));

		return Application {
			states: host.watch(),
			projects: Listing::follow(host.client()),
			sessions: Listing::follow(host.client()),
			host,
		};
	}

	/// The process that listens on the socket.
	async fn host_process(&self) -> Option<i32> {
		let stream = UnixStream::connect(socket_path_in(&self.state_directory())).await.ok()?;

		return stream.peer_cred().ok()?.pid();
	}
}

struct Application {
	host: LocalHost,
	states: watch::Receiver<LocalHostState>,
	projects: watch::Receiver<Listing<Project>>,
	sessions: watch::Receiver<Listing<Session>>,
}

impl Application {
	async fn is(&mut self, expected: &LocalHostState) -> TestResult {
		timeout(PATIENCE, self.states.wait_for(|state| return state == expected)).await??;

		return Ok(());
	}

	/// The sessions as `expected` accepts them, each as its project and its state.
	async fn shows(&mut self, expected: &[(&str, SessionState, bool)]) -> TestResult {
		let expected: Vec<_> = expected
			.iter()
			.map(|(project, state, waits)| return ((*project).to_owned(), state.clone(), *waits))
			.collect();

		timeout(
			PATIENCE,
			self.sessions
				.wait_for(|listing| return listing.status == Status::Ready && rows(listing) == expected),
		)
		.await??;

		return Ok(());
	}
}

/// Each session as its project, its state and whether it waits for the person.
fn rows(listing: &Listing<Session>) -> Vec<(String, SessionState, bool)> {
	return listing
		.entries
		.iter()
		.map(|session| {
			let project = session.project.as_ref().map_or_default(ToString::to_string);

			return (project, session.state.clone(), session.waiting_for_person);
		})
		.collect();
}

/// The example that Cargo builds with the tests, beside their own folder.
fn scripted_host() -> PathBuf {
	return Path::new(env!("CARGO_TARGET_TMPDIR")).with_file_name("debug/examples/scripted_host");
}

/// Ends a host and waits until it is gone, because it keeps the lock of its state directory while its agents end.
async fn end(process: i32) -> TestResult {
	let process = process.to_string();
	let signal = |arguments: &[&str]| return Command::new("kill").args(arguments).stderr(Stdio::null()).status();

	if !signal(&[&process])?.success() {
		return Err(format!("cannot end process {process}").into());
	}

	return timeout(PATIENCE, async {
		while signal(&["-0", &process])?.success() {
			sleep(Duration::from_millis(20)).await;
		}

		return Ok(());
	})
	.await?;
}

/// The sessions of `examples/scripted_host` once each reached its state.
const SESSIONS: [(&str, SessionState, bool); 5] = [
	("application", SessionState::Working, true),
	("host", SessionState::Working, false),
	("plugins", SessionState::Active, false),
	("database", SessionState::Active, false),
	("documentation", SessionState::Settled, false),
];

#[tokio::test]
async fn an_application_without_a_host_starts_one_and_shows_its_sessions() -> TestResult {
	let computer = Computer::new()?;
	let mut application = computer.open_application();

	application.is(&LocalHostState::Connected).await?;
	application.shows(&SESSIONS).await?;

	let projects = timeout(PATIENCE, application.projects.wait_for(|listing| return listing.status == Status::Ready))
		.await??
		.entries
		.iter()
		.map(|project| return project.name.clone())
		.collect::<Vec<_>>();

	assert_eq!(projects, ["Application", "Host", "Plugins", "Database", "Documentation"]);

	return Ok(());
}

#[tokio::test]
async fn a_host_outlives_the_application_that_started_it() -> TestResult {
	let computer = Computer::new()?;
	let mut application = computer.open_application();

	application.is(&LocalHostState::Connected).await?;

	let first = computer.host_process().await;

	drop(application);

	let mut application = computer.open_application();
	application.is(&LocalHostState::Connected).await?;

	assert!(first.is_some());
	assert_eq!(computer.host_process().await, first);

	return Ok(());
}

#[tokio::test]
async fn an_application_shows_the_sessions_again_when_a_host_is_back() -> TestResult {
	let computer = Computer::new()?;
	let mut application = computer.open_application();

	application.shows(&SESSIONS).await?;

	end(computer.host_process().await.ok_or("no host listens")?).await?;
	let log_file = Some(host_log_path_in(&computer.state_directory()));
	application.is(&LocalHostState::Reconnecting { log_file }).await?;

	// Nobody but the person brings a host back. Another application of theirs starts one here.
	let mut other = computer.open_application();
	other.is(&LocalHostState::Connected).await?;
	application.is(&LocalHostState::Connected).await?;

	// The agents ended with the first host, so nothing works or waits any more (D-0042).
	application
		.shows(&[
			("application", SessionState::Active, false),
			("host", SessionState::Active, false),
			("plugins", SessionState::Active, false),
			("database", SessionState::Active, false),
			("documentation", SessionState::Settled, false),
		])
		.await?;

	return Ok(());
}

#[tokio::test]
async fn a_session_that_the_person_settles_changes_in_the_list() -> TestResult {
	let computer = Computer::new()?;
	let mut application = computer.open_application();

	application.shows(&SESSIONS).await?;

	let session = application.sessions.borrow().entries[2].identifier.clone();
	application
		.host
		.client()
		.request::<SessionSettle>(&SessionParameters { session })
		.await?;

	let mut settled = SESSIONS;
	settled[2].1 = SessionState::Settled;

	application.shows(&settled).await?;

	return Ok(());
}

/// The process of the agent of each session without a project, which the scripted agent writes in the folder where it runs.
fn agents_in_folders(state_directory: &Path) -> io::Result<Vec<String>> {
	return fs::read_dir(state_directory.join("profiles").join(DEFAULT_PROFILE).join("session-folders"))?
		.map(|folder| return fs::read_to_string(folder?.path().join("process")))
		.collect();
}

#[tokio::test]
async fn a_session_without_a_project_runs_in_a_folder_of_its_own() -> TestResult {
	let computer = Computer::new()?;
	let mut application = computer.open_application();

	application.shows(&SESSIONS).await?;

	for _ in 0..2 {
		let parameters =
			SessionCreateParameters { project: None, agent: AgentIdentifier::new("pi"), model: None, mode: None };
		let session = application.host.client().request::<SessionCreate>(&parameters).await?;

		assert_eq!(session.project, None);
	}

	// An agent writes its process a moment after the host has started it.
	let agents = timeout(PATIENCE, async {
		loop {
			match agents_in_folders(&computer.state_directory()) {
				Ok(agents) if agents.iter().all(|process| return !process.is_empty()) => return agents,
				_ => sleep(Duration::from_millis(20)).await,
			}
		}
	})
	.await?;

	assert_eq!(agents.len(), 2);
	assert_ne!(agents[0], agents[1]);

	return Ok(());
}

#[tokio::test(flavor = "multi_thread")]
async fn a_session_that_is_not_open_says_what_it_waits_for() -> TestResult {
	let computer = Computer::new()?;
	let mut application = computer.open_application();

	application.is(&LocalHostState::Connected).await?;

	let waiting = timeout(
		PATIENCE,
		application
			.sessions
			.wait_for(|listing| return listing.entries.iter().any(|session| return session.waiting_for_person)),
	)
	.await??
	.entries
	.iter()
	.find(|session| return session.waiting_for_person)
	.map(|session| return session.identifier.clone())
	.ok_or("no session waits")?;

	let client = application.host.client();
	let summary = timeout(PATIENCE, SessionSummary::read(client, waiting))
		.await?
		.ok_or("the host has no summary")?;

	assert_eq!(summary.waiting.len(), 1);
	assert!(summary.waiting.iter().all(|ask| return *ask != AskSummary::Question));

	let unknown = SessionSummary::read(client, SessionIdentifier::new("gone"));
	assert_eq!(timeout(PATIENCE, unknown).await?, None);

	return Ok(());
}

#[tokio::test]
async fn a_summary_does_not_wait_for_a_host_that_never_answers() -> TestResult {
	let computer = Computer::new()?;
	let client = Client::start(ClientConfiguration::in_state_directory(&computer.state_directory()));
	let summary = SessionSummary::read(&client, SessionIdentifier::new("silent"));

	assert_eq!(timeout(Duration::from_secs(10), summary).await?, None);

	return Ok(());
}
