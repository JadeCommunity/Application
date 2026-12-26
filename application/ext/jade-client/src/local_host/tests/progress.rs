use super::support::failed;
use crate::ConnectionState;
use crate::local_host::HostEnd;
use crate::local_host::HostFailure;
use crate::local_host::HostLauncher;
use crate::local_host::HostTrace;
use crate::local_host::LocalHostState;
use crate::local_host::progress::Progress;
use jade_protocol::NoCommonVersion;
use jade_protocol::ProtocolVersion;
use jade_protocol::SUPPORTED_VERSIONS;
use jade_protocol::VersionRange;
use std::future::pending;
use std::path::PathBuf;
use std::time::Duration;
use tokio::time::Instant;

const CONNECTED: ConnectionState = ConnectionState::Connected;

const fn reconnecting(failed_attempts: u32) -> ConnectionState {
	return ConnectionState::Reconnecting { failed_attempts, delay: Duration::from_millis(100) };
}

fn failure() -> HostFailure {
	return HostFailure { reason: "boom".to_owned(), log_file: None };
}

fn ended_again_and_again() -> HostFailure {
	return HostFailure { reason: "The host ended again and again. The last time: boom".to_owned(), ..failure() };
}

fn log_file() -> PathBuf {
	return PathBuf::from("/state/jade/logs/host.log");
}

/// A launcher that never starts one, for a host that left this trace.
struct Left(HostTrace);

impl HostLauncher for Left {
	fn trace(&self) -> HostTrace {
		return self.0;
	}

	fn log_file(&self) -> Option<PathBuf> {
		return Some(log_file());
	}

	async fn start(&self) -> HostEnd {
		return pending().await;
	}
}

/// Progress on a clock of its own.
struct Trial {
	progress: Progress,
	now: Instant,
}

impl Trial {
	fn new() -> Self {
		return Self { progress: Progress::default(), now: Instant::now() };
	}

	/// One whose client was connected for so long and then lost its host.
	fn after_a_loss(connected: Duration) -> Self {
		let mut trial = Self::new();
		trial.lose_after(connected);

		return trial;
	}

	fn lose_after(&mut self, connected: Duration) {
		self.progress.observe(&CONNECTED, self.now);

		self.now += connected;
		self.progress.observe(&reconnecting(0), self.now);
	}

	fn is_start_due(&mut self, state: &ConnectionState, trace: HostTrace) -> bool {
		self.progress.observe(state, self.now);

		return self.progress.is_start_due(state, &Left(trace), self.now);
	}

	/// How long the application waits before it brings back a host that crashed, or nothing when it does not.
	fn wait_for_a_start(&mut self) -> Option<Duration> {
		let since = self.now;

		if !self.is_start_due(&reconnecting(1), HostTrace::Crashed) {
			self.now = self.progress.due()?;
			assert!(self.is_start_due(&reconnecting(2), HostTrace::Crashed));
		}

		return Some(self.now - since);
	}

	fn shown(&self) -> LocalHostState {
		return self.progress.display(&reconnecting(1), Some(log_file()));
	}
}

const MOMENT: Duration = Duration::from_millis(500);

const LONG: Duration = Duration::from_secs(60);

#[test]
fn progress_starts_a_host_once_when_the_first_attempt_fails() {
	let mut trial = Trial::new();

	assert!(!trial.is_start_due(&ConnectionState::Connecting, HostTrace::Stopped));
	assert!(trial.is_start_due(&reconnecting(1), HostTrace::Stopped));
	assert!(!trial.is_start_due(&reconnecting(2), HostTrace::Stopped));
	assert!(!trial.is_start_due(&reconnecting(1), HostTrace::Crashed));
}

#[test]
fn progress_starts_no_host_for_a_connection_that_was_just_lost() {
	assert!(!Trial::new().is_start_due(&reconnecting(0), HostTrace::Crashed));
	assert!(!Trial::after_a_loss(LONG).is_start_due(&reconnecting(0), HostTrace::Crashed));
}

#[test]
fn progress_starts_no_host_after_one_that_was_stopped() {
	let mut trial = Trial::after_a_loss(LONG);

	// It ends its agents first, and has its lock until then.
	assert!(!trial.is_start_due(&reconnecting(1), HostTrace::Held));
	assert!(!trial.is_start_due(&reconnecting(2), HostTrace::Stopped));

	trial
		.progress
		.record(HostEnd { failure: failure(), was_stopped: true }, HostTrace::Stopped);

	assert!(!trial.is_start_due(&reconnecting(3), HostTrace::Stopped));
	assert_eq!(trial.shown(), LocalHostState::Reconnecting { log_file: Some(log_file()) });
}

#[test]
fn progress_brings_back_a_host_that_ended_with_an_error() {
	let mut trial = Trial::new();

	trial.progress.observe(&CONNECTED, trial.now);
	trial.progress.record(failed(failure()), HostTrace::Stopped);

	assert!(trial.is_start_due(&reconnecting(1), HostTrace::Stopped));
	assert_eq!(trial.shown(), LocalHostState::Reconnecting { log_file: Some(log_file()) });
}

#[test]
fn progress_waits_longer_each_time_and_then_says_what_is_wrong() {
	let mut trial = Trial::after_a_loss(MOMENT);

	for seconds in [0, 1, 4] {
		assert_eq!(trial.wait_for_a_start(), Some(Duration::from_secs(seconds)));
		trial.lose_after(MOMENT);
		trial.progress.record(failed(failure()), HostTrace::Crashed);
	}

	assert_eq!(trial.wait_for_a_start(), None);
	assert_eq!(trial.shown(), LocalHostState::NotStarted(ended_again_and_again()));

	// A person can still start one by hand.
	trial.progress.observe(&CONNECTED, trial.now);
	assert_eq!(trial.progress.display(&CONNECTED, None), LocalHostState::Connected);
}

#[test]
fn progress_starts_a_host_again_when_the_person_wants_it() {
	// The first host did not start, and the next ones.
	let mut never = Trial::new();

	for _ in 0..2 {
		assert!(never.is_start_due(&reconnecting(1), HostTrace::Stopped));
		never.progress.record(failed(failure()), HostTrace::Stopped);
		assert!(!never.is_start_due(&reconnecting(1), HostTrace::Stopped));

		never.progress.try_again();
		assert_eq!(never.shown(), LocalHostState::Connecting);
	}

	// The last of several said why it ended, so it left nothing of a crash.
	let mut trial = Trial::after_a_loss(MOMENT);

	while trial.wait_for_a_start().is_some() {
		trial.progress.record(failed(failure()), HostTrace::Stopped);
	}

	assert!(!trial.is_start_due(&reconnecting(1), HostTrace::Stopped));
	trial.progress.try_again();
	assert_eq!(trial.shown(), LocalHostState::Reconnecting { log_file: Some(log_file()) });
	assert!(trial.is_start_due(&reconnecting(1), HostTrace::Stopped));
}

#[test]
fn progress_takes_no_wish_for_another_host_while_one_can_come() {
	let mut trial = Trial::after_a_loss(LONG);

	trial.progress.try_again();

	assert!(!trial.is_start_due(&reconnecting(1), HostTrace::Stopped));
}

#[test]
fn progress_counts_the_hosts_that_end_before_they_serve_too() {
	let mut trial = Trial::after_a_loss(LONG);

	for seconds in [0, 1, 4] {
		assert_eq!(trial.wait_for_a_start(), Some(Duration::from_secs(seconds)));
		trial.progress.record(failed(failure()), HostTrace::Crashed);
	}

	assert_eq!(trial.wait_for_a_start(), None);
	assert_eq!(trial.shown(), LocalHostState::NotStarted(ended_again_and_again()));
}

#[test]
fn progress_begins_again_after_a_host_that_worked() {
	let mut trial = Trial::after_a_loss(LONG);

	for _ in 0..5 {
		assert_eq!(trial.wait_for_a_start(), Some(Duration::ZERO));
		trial.lose_after(LONG);
	}
}

#[test]
fn progress_leaves_the_host_to_the_program_that_was_faster() {
	let mut trial = Trial::after_a_loss(MOMENT);

	assert_eq!(trial.wait_for_a_start(), Some(Duration::ZERO));

	// The other one has the lock, so this host ended with an error.
	trial.progress.record(failed(failure()), HostTrace::Held);
	assert!(!trial.is_start_due(&reconnecting(2), HostTrace::Held));

	trial.lose_after(LONG);
	assert!(!trial.is_start_due(&reconnecting(1), HostTrace::Stopped));
}

#[test]
fn progress_forgets_a_start_when_a_host_came_meanwhile() {
	let mut trial = Trial::after_a_loss(MOMENT);

	trial.wait_for_a_start();
	trial.lose_after(MOMENT);

	assert!(!trial.is_start_due(&reconnecting(1), HostTrace::Crashed));
	assert!(trial.progress.due().is_some());

	assert!(!trial.is_start_due(&reconnecting(2), HostTrace::Held));
	assert_eq!(trial.progress.due(), None);
}

#[test]
fn progress_starts_no_host_when_the_version_is_not_supported() {
	let mut trial = Trial::new();
	let error = NoCommonVersion {
		client: SUPPORTED_VERSIONS,
		host: VersionRange { minimum: ProtocolVersion(3), maximum: ProtocolVersion(3) },
	};

	let state = ConnectionState::VersionNotSupported(error);

	assert!(!trial.is_start_due(&state, HostTrace::Crashed));
	assert_eq!(
		trial.progress.display(&state, Some(log_file())),
		LocalHostState::VersionNotSupported { versions: error, log_file: Some(log_file()) }
	);
}

#[test]
fn progress_shows_connecting_until_a_host_answered_once_and_reconnecting_after() {
	let mut trial = Trial::new();

	assert_eq!(trial.progress.display(&ConnectionState::Connecting, Some(log_file())), LocalHostState::Connecting);
	assert_eq!(trial.shown(), LocalHostState::Connecting);

	trial.progress.observe(&CONNECTED, trial.now);

	assert_eq!(trial.progress.display(&CONNECTED, Some(log_file())), LocalHostState::Connected);
	assert_eq!(trial.shown(), LocalHostState::Reconnecting { log_file: Some(log_file()) });
}

#[test]
fn progress_shows_the_failure_of_a_host_that_ended_before_any_connection() {
	let mut trial = Trial::new();

	assert!(trial.is_start_due(&reconnecting(1), HostTrace::Stopped));
	trial.progress.record(failed(failure()), HostTrace::Crashed);

	assert!(!trial.is_start_due(&reconnecting(2), HostTrace::Crashed));
	assert_eq!(trial.shown(), LocalHostState::NotStarted(failure()));

	trial.progress.observe(&CONNECTED, trial.now);
	assert_eq!(trial.shown(), LocalHostState::Reconnecting { log_file: Some(log_file()) });
}
