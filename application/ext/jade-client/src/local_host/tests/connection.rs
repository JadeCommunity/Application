use super::support::ExitingLauncher;
use super::support::ServingLauncher;
use super::support::SilentLauncher;
use super::support::Starts;
use super::support::TestResult;
use super::support::configuration;
use super::support::serve;
use super::support::stop;
use super::support::wait_for;
use crate::local_host::HostFailure;
use crate::local_host::HostTrace;
use crate::local_host::LocalHost;
use crate::local_host::LocalHostState;
use jade_protocol::NoCommonVersion;
use jade_protocol::ProtocolVersion;
use jade_protocol::SUPPORTED_VERSIONS;
use jade_protocol::VersionRange;
use std::path::PathBuf;
use tempfile::TempDir;

#[tokio::test]
async fn connection_uses_the_host_that_runs_and_starts_no_other() -> TestResult {
	let directory = TempDir::new()?;
	let host = serve(directory.path())?;
	let launcher = SilentLauncher { starts: Starts::default() };
	let starts = launcher.starts.clone();

	let connection = LocalHost::start(configuration(directory.path()), launcher);
	let mut states = connection.watch();

	wait_for(&mut states, |state| return *state == LocalHostState::Connected).await?;

	assert_eq!(starts.count(), 0);

	stop(host).await;

	return Ok(());
}

#[tokio::test]
async fn connection_starts_a_host_when_none_answers_and_shows_connected() -> TestResult {
	let directory = TempDir::new()?;
	let launcher = ServingLauncher::new(directory.path(), HostTrace::Stopped);
	let starts = launcher.starts.clone();

	assert!(!directory.path().join("host.sock").exists());

	let connection = LocalHost::start(configuration(directory.path()), launcher);
	let mut states = connection.watch();

	wait_for(&mut states, |state| return *state == LocalHostState::Connected).await?;

	assert_eq!(starts.count(), 1);

	return Ok(());
}

#[tokio::test]
async fn connection_shows_connecting_while_the_host_that_it_started_has_not_served() -> TestResult {
	let directory = TempDir::new()?;
	let launcher = SilentLauncher { starts: Starts::default() };
	let starts = launcher.starts.clone();

	let connection = LocalHost::start(configuration(directory.path()), launcher);
	let states = connection.watch();

	starts.wait_for_one().await?;

	assert_eq!(*states.borrow(), LocalHostState::Connecting);
	assert_eq!(starts.count(), 1);

	return Ok(());
}

#[tokio::test]
async fn connection_connects_to_the_same_host_when_the_application_opens_again() -> TestResult {
	let directory = TempDir::new()?;
	let first = ServingLauncher::new(directory.path(), HostTrace::Stopped);
	let first_starts = first.starts.clone();

	let connection = LocalHost::start(configuration(directory.path()), first);
	let mut states = connection.watch();

	wait_for(&mut states, |state| return *state == LocalHostState::Connected).await?;

	// The person quits the application. The host belongs to no connection, so it stays.
	drop(connection);

	let second = SilentLauncher { starts: Starts::default() };
	let second_starts = second.starts.clone();

	let connection = LocalHost::start(configuration(directory.path()), second);
	let mut states = connection.watch();

	wait_for(&mut states, |state| return *state == LocalHostState::Connected).await?;

	assert_eq!(first_starts.count(), 1);
	assert_eq!(second_starts.count(), 0);

	return Ok(());
}

#[tokio::test]
async fn connection_shows_the_reason_and_the_log_file_when_the_host_does_not_start() -> TestResult {
	let directory = TempDir::new()?;
	let log_file = PathBuf::from("/state/jade/logs/host.log");
	let failure =
		HostFailure { reason: "jade: the configuration: unknown key".to_owned(), log_file: Some(log_file.clone()) };
	let launcher = ExitingLauncher { starts: Starts::default(), failure };

	let connection = LocalHost::start(configuration(directory.path()), launcher);
	let mut states = connection.watch();

	let state = wait_for(&mut states, |state| return matches!(state, LocalHostState::NotStarted(_))).await?;

	assert_eq!(
		state,
		LocalHostState::NotStarted(HostFailure {
			reason: "jade: the configuration: unknown key".to_owned(),
			log_file: Some(log_file),
		})
	);

	return Ok(());
}

#[tokio::test]
async fn connection_shows_connected_when_a_host_answers_after_one_did_not_start() -> TestResult {
	let directory = TempDir::new()?;
	let failure = HostFailure { reason: "a host is already running".to_owned(), log_file: None };
	let launcher = ExitingLauncher { starts: Starts::default(), failure };

	let connection = LocalHost::start(configuration(directory.path()), launcher);
	let mut states = connection.watch();

	wait_for(&mut states, |state| return matches!(state, LocalHostState::NotStarted(_))).await?;

	let host = serve(directory.path())?;

	wait_for(&mut states, |state| return *state == LocalHostState::Connected).await?;
	stop(host).await;

	return Ok(());
}

#[tokio::test]
async fn connection_shows_reconnecting_when_the_host_goes_away_and_connected_when_one_answers() -> TestResult {
	let directory = TempDir::new()?;
	let host = serve(directory.path())?;
	let launcher = SilentLauncher { starts: Starts::default() };
	let starts = launcher.starts.clone();

	let connection = LocalHost::start(configuration(directory.path()), launcher);
	let mut states = connection.watch();

	wait_for(&mut states, |state| return *state == LocalHostState::Connected).await?;

	stop(host).await;

	wait_for(&mut states, |state| return *state == LocalHostState::Reconnecting { log_file: None }).await?;

	let host = serve(directory.path())?;

	wait_for(&mut states, |state| return *state == LocalHostState::Connected).await?;

	// A host that goes away is not replaced by the application, which started none.
	assert_eq!(starts.count(), 0);

	stop(host).await;

	return Ok(());
}

#[tokio::test]
async fn connection_shows_reconnecting_and_starts_no_second_host_when_the_host_that_it_started_is_stopped() -> TestResult
{
	let directory = TempDir::new()?;
	let launcher = ServingLauncher::new(directory.path(), HostTrace::Stopped);
	let starts = launcher.starts.clone();
	let hosts = launcher.hosts.clone();

	let connection = LocalHost::start(configuration(directory.path()), launcher);
	let mut states = connection.watch();

	wait_for(&mut states, |state| return *state == LocalHostState::Connected).await?;

	hosts.stop_all().await;

	wait_for(&mut states, |state| return *state == LocalHostState::Reconnecting { log_file: None }).await?;

	assert_eq!(starts.count(), 1);

	return Ok(());
}

#[tokio::test]
async fn connection_brings_back_a_host_that_crashed_whoever_started_it() -> TestResult {
	let directory = TempDir::new()?;
	let host = serve(directory.path())?;
	let launcher = ServingLauncher::new(directory.path(), HostTrace::Crashed);
	let starts = launcher.starts.clone();

	let connection = LocalHost::start(configuration(directory.path()), launcher);
	let mut states = connection.watch();

	wait_for(&mut states, |state| return *state == LocalHostState::Connected).await?;
	assert_eq!(starts.count(), 0);

	stop(host).await;

	wait_for(&mut states, |state| return *state == LocalHostState::Reconnecting { log_file: None }).await?;
	wait_for(&mut states, |state| return *state == LocalHostState::Connected).await?;
	assert_eq!(starts.count(), 1);

	return Ok(());
}

#[tokio::test]
async fn connection_shows_both_ranges_and_starts_no_host_when_the_version_is_not_supported() -> TestResult {
	let directory = TempDir::new()?;
	let host = serve(directory.path())?;
	let launcher = SilentLauncher { starts: Starts::default() };
	let starts = launcher.starts.clone();

	let newer = VersionRange { minimum: ProtocolVersion(3), maximum: ProtocolVersion(4) };
	let mut configuration = configuration(directory.path());

	configuration.versions = newer;

	let connection = LocalHost::start(configuration, launcher);
	let mut states = connection.watch();

	let state =
		wait_for(&mut states, |state| return matches!(state, LocalHostState::VersionNotSupported { .. })).await?;

	assert_eq!(
		state,
		LocalHostState::VersionNotSupported {
			versions: NoCommonVersion { client: newer, host: SUPPORTED_VERSIONS },
			log_file: None
		}
	);
	assert_eq!(starts.count(), 0);

	stop(host).await;

	return Ok(());
}
