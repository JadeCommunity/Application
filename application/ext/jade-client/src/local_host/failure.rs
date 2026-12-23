use std::path::PathBuf;

/// How a host that the application started ended before it served.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct HostFailure {
	/// What the host said, or how it ended.
	pub reason: String,

	/// The file that holds what the host wrote. `None` when no host ran.
	pub log_file: Option<PathBuf>,
}
