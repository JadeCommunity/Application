use std::path::PathBuf;

/// Why the host that the application started is not there.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct HostFailure {
	/// What the host said, or how it ended.
	pub reason: String,

	/// The file that holds what the host wrote. `None` when no host ran.
	pub log_file: Option<PathBuf>,
}
