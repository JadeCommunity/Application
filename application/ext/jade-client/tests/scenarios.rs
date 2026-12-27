//! The scenarios of T-0104 on this computer: the application starts a real host as a process, follows its lists, and sees it
//! go and come back. The host is `examples/scripted_host`, which `devenv tasks run application:scripted-host` builds.

use jade_client::Backoff;
use jade_client::Client;
use jade_client::ClientConfiguration;
use jade_client::Listing;
use jade_client::RequestError;
use jade_client::Status;
use jade_client::interface::AskSummary;
use jade_client::interface::SessionSummary;
use jade_client::local_host::HostProcess;
use jade_client::local_host::LocalHost;
use jade_client::local_host::LocalHostState;
use jade_protocol::AgentIdentifier;
use jade_protocol::Project;
use jade_protocol::Session;
use jade_protocol::SessionCreateParameters;
use jade_protocol::SessionDeleteError;
use jade_protocol::SessionDeleteOutcome;
use jade_protocol::SessionDeleteParameters;
use jade_protocol::SessionDeletion;
use jade_protocol::SessionIdentifier;
use jade_protocol::SessionState;
use jade_protocol::location::host_log_path_in;
use jade_protocol::location::socket_path_in;
use jade_protocol::method::SessionCreate;
use jade_protocol::method::SessionDelete;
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

/// Long enough for several attempts to reach a host, so an application that wants to start one has done it.
const MOMENT: Duration = Duration::from_secs(1);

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

	/// The hosts that run in the state directory, whether they serve or not.
	fn hosts(&self) -> Result<usize, Box<dyn Error>> {
		let output = Command::new("ps").args(["-axww", "-o", "args="]).output()?;
		let folder = self.state_directory().display().to_string();

		return Ok(String::from_utf8_lossy(&output.stdout)
			.lines()
			.filter(|line| return line.contains("serve") && line.contains(&folder))
			.count());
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

/// Ends a host as `jade stop --force` does, and waits until it is gone, because it keeps the lock of its state directory
/// while its agents end.
async fn stop(process: i32) -> TestResult {
	return end(process, "-TERM").await;
}

/// Ends a host as a crash does, which it cannot prevent.
async fn kill(process: i32) -> TestResult {
	return end(process, "-KILL").await;
}

async fn end(process: i32, signal_name: &str) -> TestResult {
	let process = process.to_string();
	let signal = |arguments: &[&str]| return Command::new("kill").args(arguments).stderr(Stdio::null()).status();

	if !signal(&[signal_name, &process])?.success() {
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

/// The same sessions with the next host. The agents ended with the first one, so nothing works or waits any more (D-0042).
const SESSIONS_AFTER_A_HOST: [(&str, SessionState, bool); 5] = [
	("application", SessionState::Active, false),
	("host", SessionState::Active, false),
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

	stop(computer.host_process().await.ok_or("no host listens")?).await?;
	let away = LocalHostState::Reconnecting { log_file: Some(host_log_path_in(&computer.state_directory())) };
	application.is(&away).await?;

	// Nobody but the person brings back a host that was stopped.
	sleep(MOMENT).await;
	assert_eq!(computer.hosts()?, 0);
	application.is(&away).await?;

	// Another application of theirs starts one here, as `jade restart` and an install do.
	let mut other = computer.open_application();
	other.is(&LocalHostState::Connected).await?;
	application.is(&LocalHostState::Connected).await?;

	application.shows(&SESSIONS_AFTER_A_HOST).await?;
	assert_eq!(computer.hosts()?, 1);

	return Ok(());
}

#[tokio::test]
async fn an_application_brings_back_a_host_that_was_killed() -> TestResult {
	let computer = Computer::new()?;
	let mut application = computer.open_application();

	application.shows(&SESSIONS).await?;

	let killed = computer.host_process().await.ok_or("no host listens")?;
	kill(killed).await?;

	application.shows(&SESSIONS_AFTER_A_HOST).await?;
	application.is(&LocalHostState::Connected).await?;
	assert_ne!(computer.host_process().await, Some(killed));

	return Ok(());
}

#[tokio::test]
async fn two_applications_bring_back_one_host() -> TestResult {
	let computer = Computer::new()?;
	let mut first = computer.open_application();

	first.shows(&SESSIONS).await?;

	// This one found the host, so it is not its own.
	let mut second = computer.open_application();
	second.shows(&SESSIONS).await?;

	kill(computer.host_process().await.ok_or("no host listens")?).await?;

	for application in [&mut first, &mut second] {
		application.shows(&SESSIONS_AFTER_A_HOST).await?;
		application.is(&LocalHostState::Connected).await?;
	}

	// The one that found the lock taken ended, and nothing starts another after it.
	sleep(MOMENT).await;
	assert_eq!(computer.hosts()?, 1);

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

#[tokio::test]
async fn a_session_that_is_deleted_leaves_the_lists_of_both_devices() -> TestResult {
	let computer = Computer::new()?;
	let mut application = computer.open_application();
	let mut other = computer.open_application();

	application.shows(&SESSIONS).await?;
	other.shows(&SESSIONS).await?;

	let session = application.sessions.borrow().entries[1].identifier.clone();
	let client = application.host.client();

	// The session works, and nobody agreed to end that.
	let parameters = SessionDeleteParameters { session, agreed: Some(SessionDeletion::default()) };
	let refused = client.request::<SessionDelete>(&parameters).await;
	let deletion = SessionDeletion { works: true, ..SessionDeletion::default() };

	let Err(RequestError::Method(SessionDeleteError::DeletionNotAgreed(reason))) = refused else {
		return Err(format!("the host did not ask: {refused:?}").into());
	};

	assert_eq!(reason.deletion, deletion);

	let parameters = SessionDeleteParameters { agreed: Some(deletion), ..parameters };
	let deleted = client.request::<SessionDelete>(&parameters).await?;

	assert_eq!(deleted.outcome, SessionDeleteOutcome::Deleted);

	let mut left = SESSIONS.to_vec();
	left.remove(1);

	application.shows(&left).await?;
	other.shows(&left).await?;

	return Ok(());
}

/// The process of the agent of each session without a project, which the scripted agent writes in the folder where it runs.
fn agents_in_folders(state_directory: &Path) -> io::Result<Vec<String>> {
	return fs::read_dir(state_directory.join("profiles/Default/session-folders"))?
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
