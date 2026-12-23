use crate::ConnectionState;
use crate::local_host::HostFailure;
use crate::local_host::LocalHostState;
use crate::local_host::progress::Progress;
use jade_protocol::NoCommonVersion;
use jade_protocol::ProtocolVersion;
use jade_protocol::SUPPORTED_VERSIONS;
use jade_protocol::VersionRange;
use std::path::PathBuf;
use std::time::Duration;

fn reconnecting(failed_attempts: u32) -> ConnectionState {
	return ConnectionState::Reconnecting { failed_attempts, delay: Duration::from_millis(100) };
}

fn failure() -> HostFailure {
	return HostFailure { reason: "boom".to_owned(), log_file: None };
}

fn log_file() -> PathBuf {
	return PathBuf::from("/state/jade/logs/host.log");
}

#[test]
fn progress_starts_a_host_once_when_the_first_attempt_fails() {
	let mut progress = Progress::default();

	assert!(!progress.observe(&ConnectionState::Connecting));
	assert!(progress.observe(&reconnecting(1)));
	assert!(!progress.observe(&reconnecting(2)));
	assert!(!progress.observe(&reconnecting(1)));
}

#[test]
fn progress_starts_no_host_for_a_connection_that_was_just_lost() {
	let mut progress = Progress::default();

	assert!(!progress.observe(&reconnecting(0)));
}

#[test]
fn progress_starts_no_host_after_the_client_connected() {
	let mut progress = Progress::default();

	assert!(!progress.observe(&ConnectionState::Connected));
	assert!(!progress.observe(&reconnecting(1)));
}

#[test]
fn progress_starts_no_host_when_the_version_is_not_supported() {
	let mut progress = Progress::default();
	let error = NoCommonVersion {
		client: SUPPORTED_VERSIONS,
		host: VersionRange { minimum: ProtocolVersion(2), maximum: ProtocolVersion(2) },
	};

	assert!(!progress.observe(&ConnectionState::VersionNotSupported(error)));
	assert_eq!(
		progress.display(&ConnectionState::VersionNotSupported(error), Some(log_file())),
		LocalHostState::VersionNotSupported { versions: error, log_file: Some(log_file()) }
	);
}

#[test]
fn progress_shows_connecting_until_a_host_answered_once_and_reconnecting_after() {
	let mut progress = Progress::default();

	assert_eq!(progress.display(&ConnectionState::Connecting, Some(log_file())), LocalHostState::Connecting);
	assert_eq!(progress.display(&reconnecting(3), Some(log_file())), LocalHostState::Connecting);

	progress.observe(&ConnectionState::Connected);

	assert_eq!(progress.display(&ConnectionState::Connected, Some(log_file())), LocalHostState::Connected);
	assert_eq!(
		progress.display(&reconnecting(0), Some(log_file())),
		LocalHostState::Reconnecting { log_file: Some(log_file()) }
	);
}

#[test]
fn progress_shows_the_failure_of_a_host_that_ended_before_any_connection() {
	let mut progress = Progress::default();

	progress.observe(&reconnecting(1));
	progress.record(failure());

	assert_eq!(progress.display(&reconnecting(2), Some(log_file())), LocalHostState::NotStarted(failure()));

	progress.observe(&ConnectionState::Connected);

	assert_eq!(progress.display(&ConnectionState::Connected, Some(log_file())), LocalHostState::Connected);
	assert_eq!(
		progress.display(&reconnecting(0), Some(log_file())),
		LocalHostState::Reconnecting { log_file: Some(log_file()) }
	);
}

#[test]
fn progress_ignores_the_end_of_a_host_after_the_client_connected() {
	let mut progress = Progress::default();

	progress.observe(&ConnectionState::Connected);
	progress.record(failure());

	assert_eq!(
		progress.display(&reconnecting(0), Some(log_file())),
		LocalHostState::Reconnecting { log_file: Some(log_file()) }
	);
}
