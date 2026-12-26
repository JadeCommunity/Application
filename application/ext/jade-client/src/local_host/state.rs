use super::HostFailure;
use jade_protocol::NoCommonVersion;
use std::path::PathBuf;

/// The state of the connection to the host of this computer, for an interface to show.
///
/// A state where something is wrong has the path of the log, when there is one: the host that a person starts in a
/// terminal writes none.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum LocalHostState {
	/// The application looks for a host, or waits for the one that it started.
	Connecting,

	Connected,

	/// The host was there and went away. The client keeps trying to reach it, and the application brings it back when it
	/// crashed.
	Reconnecting {
		log_file: Option<PathBuf>,
	},

	/// The host and the application share no protocol version, and the client stopped trying.
	VersionNotSupported {
		versions: NoCommonVersion,
		log_file: Option<PathBuf>,
	},

	/// No host answers, and the application does not start another by itself: the one that it started ended before it
	/// served, or crashed again and again. The client keeps trying, so a host that a person starts by hand still connects.
	NotStarted(HostFailure),
}
