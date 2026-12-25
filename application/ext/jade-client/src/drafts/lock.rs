use std::fs;
use std::fs::File;
use std::fs::OpenOptions;
use std::fs::TryLockError;
use std::io;
use std::io::ErrorKind;
use std::os::unix::fs::MetadataExt;
use std::os::unix::fs::OpenOptionsExt;
use std::path::Path;
use std::path::PathBuf;

/// A file that this process holds locked. The system gives the lock back when the process ends, however it ends.
#[derive(Debug)]
pub struct Lock {
	path: PathBuf,
	_file: File,
}

impl Lock {
	/// Takes the lock of the file `path`, which is made when it is not there. `None` while another process has it.
	pub fn take(path: PathBuf) -> io::Result<Option<Self>> {
		let file = OpenOptions::new()
			.create(true)
			.truncate(false)
			.write(true)
			.mode(0o600)
			.open(&path)?;

		match file.try_lock() {
			Ok(()) => {}
			Err(TryLockError::WouldBlock) => return Ok(None),
			Err(TryLockError::Error(error)) => return Err(error),
		}

		// Another process can remove the file between its opening and its lock, which then holds nothing.
		return Ok(is_at(&file, &path)?.then_some(Self { path, _file: file }));
	}

	/// Removes the file, once there is nothing left that it keeps.
	pub fn remove(self) -> io::Result<()> {
		return fs::remove_file(&self.path);
	}
}

fn is_at(file: &File, path: &Path) -> io::Result<bool> {
	return match fs::metadata(path) {
		Ok(metadata) => Ok(metadata.ino() == file.metadata()?.ino()),
		Err(error) if error.kind() == ErrorKind::NotFound => Ok(false),
		Err(error) => Err(error),
	};
}
