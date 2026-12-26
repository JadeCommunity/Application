use super::HostEnd;
use super::HostFailure;
use super::HostLauncher;
use super::HostTrace;
use super::LocalHostState;
use crate::ConnectionState;
use std::mem;
use std::path::PathBuf;
use std::time::Duration;
use tokio::time::Instant;

/// How long the application waits before it brings a host back, for each time in a row. After the last one it stops, because
/// a host that dies again and again needs the person.
const WAITS: [Duration; 3] = [Duration::ZERO, Duration::from_secs(1), Duration::from_secs(4)];

/// A host that was connected for this long works, so when it crashes the count starts again.
const STEADY: Duration = Duration::from_secs(60);

/// What the application knows about its host, besides the state of the client.
#[derive(Debug, Default)]
pub struct Progress {
	/// The application started the first host, or tried to.
	launched: bool,

	/// The client reached a host at some point.
	connected_once: bool,

	/// Since when the client is connected, while it is.
	connected_at: Option<Instant>,

	/// How many times in a row the application brought a host back.
	returns: usize,

	/// When it brings the next one back, while it waits for that.
	due: Option<Instant>,

	/// How the last host that the application started ended, unless that was a stop.
	crash: Option<HostFailure>,

	/// Why there is no host, once the application does not start another by itself.
	failure: Option<HostFailure>,
}

impl Progress {
	/// Takes in a new state of the client.
	pub fn observe(&mut self, state: &ConnectionState, now: Instant) {
		if matches!(state, ConnectionState::Connected) {
			self.connected_once = true;
			self.connected_at.get_or_insert(now);
			self.due = None;
			self.crash = None;
			self.failure = None;

			return;
		}

		if self.connected_at.take().is_some_and(|since| return now - since >= STEADY) {
			self.returns = 0;
		}
	}

	/// Takes in that the host that the application started ended, and what is in the state directory after it.
	pub fn record(&mut self, end: HostEnd, trace: HostTrace) {
		if !self.connected_once {
			self.failure = Some(end.failure);

			return;
		}

		// With the lock taken, another program was faster, and this host ended because of that one.
		let has_crashed = !end.was_stopped && trace != HostTrace::Held;

		self.crash = has_crashed.then_some(end.failure);
	}

	/// The person wants another try, once the application gave up.
	pub fn try_again(&mut self) {
		let Some(failure) = self.failure.take() else {
			return;
		};

		// As after a crash, so that a host comes also when the last one left nothing.
		self.crash = Some(failure);
		self.launched = false;
		self.returns = 0;
	}

	/// Whether the application has to start a host now, while none that it started runs. It counts as started then.
	///
	/// It starts one when the first attempt to reach a host failed, and when a host that was there crashed. One that was
	/// stopped stays away: `jade restart` and an install start the next one themselves.
	pub fn is_start_due(&mut self, state: &ConnectionState, launcher: &impl HostLauncher, now: Instant) -> bool {
		// A failed attempt count of zero is a connection that was just lost, and another host can listen already.
		let is_away = matches!(state, ConnectionState::Reconnecting { failed_attempts: 1.., .. });

		if !is_away || self.failure.is_some() {
			return false;
		}

		if !self.connected_once {
			return !mem::replace(&mut self.launched, true);
		}

		let has_crashed = match launcher.trace() {
			HostTrace::Held => false,
			HostTrace::Stopped => self.crash.is_some(),
			HostTrace::Crashed => true,
		};

		if !has_crashed {
			self.due = None;

			return false;
		}

		let Some(wait) = WAITS.get(self.returns) else {
			self.failure = Some(match self.crash.take() {
				Some(HostFailure { reason, log_file }) => {
					HostFailure { reason: format!("The host ended again and again. The last time: {reason}"), log_file }
				}
				None => HostFailure {
					reason: "The host ended again and again, and did not say why.".to_owned(),
					log_file: launcher.log_file(),
				},
			});

			return false;
		};

		if now < *self.due.get_or_insert(now + *wait) {
			return false;
		}

		self.due = None;
		self.returns += 1;

		return true;
	}

	/// When to ask again whether a start is due, while the application waits to bring a host back.
	#[must_use]
	pub const fn due(&self) -> Option<Instant> {
		return self.due;
	}

	/// What an interface shows for the state of the client, with the log of the launcher.
	#[must_use]
	pub fn display(&self, state: &ConnectionState, log_file: Option<PathBuf>) -> LocalHostState {
		return match state {
			ConnectionState::Connected => LocalHostState::Connected,
			ConnectionState::VersionNotSupported(versions) => {
				LocalHostState::VersionNotSupported { versions: *versions, log_file }
			}
			ConnectionState::Connecting | ConnectionState::Reconnecting { .. } => match &self.failure {
				Some(failure) => LocalHostState::NotStarted(failure.clone()),
				None if self.connected_once => LocalHostState::Reconnecting { log_file },
				None => LocalHostState::Connecting,
			},
		};
	}
}
