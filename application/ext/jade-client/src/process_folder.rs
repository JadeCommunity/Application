use std::collections::hash_map::RandomState;
use std::fs;
use std::fs::DirBuilder;
use std::fs::File;
use std::fs::OpenOptions;
use std::fs::TryLockError;
use std::hash::BuildHasher;
use std::io;
use std::io::ErrorKind;
use std::os::unix::fs::DirBuilderExt;
use std::os::unix::fs::MetadataExt;
use std::os::unix::fs::OpenOptionsExt;
use std::path::Path;
use std::path::PathBuf;

/// The extension of the file beside a folder that its process holds locked.
const LOCK_EXTENSION: &str = "lock";

/// Only the person reads what is in the folders.
const PRIVATE_FOLDER: u32 = 0o700;
const PRIVATE_FILE: u32 = 0o600;

/// A folder that belongs to this process. Two copies of the application that run at the same time each have their own.
///
/// The process holds a file beside the folder locked. The system gives the lock back when the process ends, however it
/// ends, and the folder is then abandoned: the next process takes it.
#[derive(Debug)]
pub struct ProcessFolder {
	path: PathBuf,
	lock_path: PathBuf,
	lock: File,
}

impl ProcessFolder {
	/// Makes a new folder in `parent`, which is there.
	pub fn create(parent: &Path) -> io::Result<Self> {
		loop {
			let name = format!("{:016x}.{LOCK_EXTENSION}", RandomState::new().hash_one(std::process::id()));

			// Another process that starts now can take the file before this one has its lock.
			if let Some(folder) = Self::take(parent.join(name))? {
				return Ok(folder);
			}
		}
	}

	/// Takes the folders in `parent` that belong to no process that runs.
	pub fn take_abandoned(parent: &Path) -> io::Result<impl Iterator<Item = io::Result<Self>>> {
		return Ok(fs::read_dir(parent)?.filter_map(|entry| {
			let path = match entry {
				Ok(entry) => entry.path(),
				Err(error) => return Some(Err(error)),
			};

			let is_lock = path.extension().is_some_and(|extension| return extension == LOCK_EXTENSION);

			return if is_lock { Self::take(path).transpose() } else { None };
		}));
	}

	pub fn path(&self) -> &Path {
		return &self.path;
	}

	/// Removes the folder with what is in it. What cannot be removed stays for the next process.
	pub fn remove(&self) -> io::Result<()> {
		fs::remove_dir_all(&self.path)?;

		return fs::remove_file(&self.lock_path);
	}

	/// Removes the folder once nothing is in it. One that still has something stays for the next process.
	pub fn remove_empty(&self) -> io::Result<()> {
		fs::remove_dir(&self.path)?;

		return fs::remove_file(&self.lock_path);
	}

	/// Takes the folder of the lock `lock_path`, and makes both when they are not there. `None` while another process has it.
	fn take(lock_path: PathBuf) -> io::Result<Option<Self>> {
		let lock = OpenOptions::new()
			.create(true)
			.truncate(false)
			.write(true)
			.mode(PRIVATE_FILE)
			.open(&lock_path)?;

		match lock.try_lock() {
			Ok(()) => {}
			Err(TryLockError::WouldBlock) => return Ok(None),
			Err(TryLockError::Error(error)) => return Err(error),
		}

		// Another process can remove the file between its opening and its lock, which then holds nothing.
		if !is_at(&lock, &lock_path)? {
			return Ok(None);
		}

		let path = lock_path.with_extension("");
		make_private_folder(&path)?;

		return Ok(Some(Self { path, lock_path, lock }));
	}
}

/// A program that this process starts at the same moment has a copy of the open file until it runs, and the lock would stay
/// with that copy. The next process would then take the folder for one in use.
impl Drop for ProcessFolder {
	fn drop(&mut self) {
		let _ = self.lock.unlock();
	}
}

/// Makes a folder that only the person can open, and those that lead to it. One that is there stays as it is.
pub fn make_private_folder(path: &Path) -> io::Result<()> {
	return DirBuilder::new().recursive(true).mode(PRIVATE_FOLDER).create(path);
}

fn is_at(file: &File, path: &Path) -> io::Result<bool> {
	return match fs::metadata(path) {
		Ok(metadata) => Ok(metadata.ino() == file.metadata()?.ino()),
		Err(error) if error.kind() == ErrorKind::NotFound => Ok(false),
		Err(error) => Err(error),
	};
}
