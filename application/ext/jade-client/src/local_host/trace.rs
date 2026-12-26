use std::fs::File;
use std::fs::TryLockError;
use std::io;
use std::io::ErrorKind;
use std::io::Read;
use std::path::Path;

/// The lock file of a host in its state directory, as `jade_host::state::LOCK_FILE_NAME`. The application does not depend
/// on that crate, which has the runtime of the plugins.
const LOCK_FILE_NAME: &str = "host.lock";

/// What the last host left in its state directory, which tells a host that was stopped from one that crashed.
///
/// A host writes its process into its lock file and locks it. When it ends by itself, it empties the file: after
/// `jade stop`, `jade restart`, the install of a new version or a signal that asks it to end. A host that is killed cannot,
/// and only the operating system takes its lock away.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum HostTrace {
	/// A host has the lock: it runs, it starts, or it is still ending its agents.
	Held,

	/// No host runs, and nothing says that the last one crashed. That of an older version never says it.
	Stopped,

	/// No host runs, and the last one did not end by itself.
	Crashed,
}

impl HostTrace {
	/// Reads it from a state directory. A lock file that cannot be read says nothing, so it counts as that of a host that was
	/// stopped: a host too few is better than one that nobody wants back.
	#[must_use]
	pub fn read(state_directory: &Path) -> Self {
		return read(&state_directory.join(LOCK_FILE_NAME)).unwrap_or(Self::Stopped);
	}
}

fn read(path: &Path) -> io::Result<HostTrace> {
	let mut file = match File::open(path) {
		Ok(file) => file,
		Err(error) if error.kind() == ErrorKind::NotFound => return Ok(HostTrace::Stopped),
		Err(error) => return Err(error),
	};

	// Shared and for an instant, as `jade status` looks at it: a host that starts right now tries again. It goes with the
	// file at the end, so the text is not that of a host that comes in between.
	match file.try_lock_shared() {
		Ok(()) => {}
		Err(TryLockError::WouldBlock) => return Ok(HostTrace::Held),
		Err(TryLockError::Error(error)) => return Err(error),
	}

	let mut process = String::new();
	file.read_to_string(&mut process)?;

	return Ok(if process.trim().is_empty() { HostTrace::Stopped } else { HostTrace::Crashed });
}
