use super::HostFailure;
use super::LocalHostState;
use crate::ConnectionState;
use std::path::PathBuf;

/// What the application knows about its host, besides the state of the client.
#[derive(Debug, Default)]
pub struct Progress {
	/// The application started a host, or tried to.
	launched: bool,

	/// The client reached a host at some point.
	connected_once: bool,

	failure: Option<HostFailure>,
}

impl Progress {
	/// Takes in a state of the client. Returns `true` when the application has to start a host now: the first
	/// attempt to reach one failed, and the application has not started one.
	pub fn observe(&mut self, state: &ConnectionState) -> bool {
		if matches!(state, ConnectionState::Connected) {
			self.connected_once = true;
			self.failure = None;

			return false;
		}

		// A failed attempt count of zero is a connection that was just lost, which means a host ran.
		let ConnectionState::Reconnecting { failed_attempts, .. } = state else {
			return false;
		};

		if *failed_attempts == 0 || self.launched || self.connected_once {
			return false;
		}

		self.launched = true;

		return true;
	}

	/// The host that the application started ended. It counts as a failure to start when the client never
	/// reached a host, and otherwise the client's own state tells that the host went away.
	pub fn record(&mut self, failure: HostFailure) {
		if !self.connected_once {
			self.failure = Some(failure);
		}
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
