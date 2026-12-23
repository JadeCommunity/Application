use super::HostFailure;
use std::path::PathBuf;

/// Starts a host on the person's computer.
pub trait HostLauncher: Send + Sync {
	/// Starts a host and resolves when it ends, with why it ended. The future stays pending while the host runs,
	/// and dropping it must not end the host: the host outlives the application.
	fn start(&self) -> impl Future<Output = HostFailure> + Send;

	/// The file that has what the hosts started here wrote, when there is one.
	fn log_file(&self) -> Option<PathBuf>;
}
