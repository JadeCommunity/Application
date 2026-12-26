use super::HostFailure;
use super::HostTrace;
use std::path::PathBuf;

/// How a host that the application started ended.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct HostEnd {
	/// What it said, or how it ended.
	pub failure: HostFailure,

	/// It ended without an error, as a host does that is told to stop.
	pub was_stopped: bool,
}

/// Starts a host on the person's computer.
pub trait HostLauncher: Send + Sync {
	/// Starts a host and resolves when it ends, with how it ended. The future stays pending while the host runs,
	/// and dropping it must not end the host: the host outlives the application.
	fn start(&self) -> impl Future<Output = HostEnd> + Send;

	/// What the last host left, whoever started it.
	fn trace(&self) -> HostTrace;

	/// The file that has what the hosts started here wrote, when there is one.
	fn log_file(&self) -> Option<PathBuf>;
}
