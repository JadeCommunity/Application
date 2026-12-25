use std::collections::hash_map::RandomState;
use std::fs;
use std::fs::DirBuilder;
use std::fs::File;
use std::fs::TryLockError;
use std::hash::BuildHasher;
use std::io;
use std::os::unix::fs::DirBuilderExt;
use std::path::Path;
use std::path::PathBuf;

/// The extension of the file beside a folder that its process holds locked.
const LOCK_EXTENSION: &str = "lock";

/// Only the person reads the images of their conversations.
const PRIVATE: u32 = 0o700;

/// A folder for as long as this process runs. The next process removes that of one which ended without doing it.
#[derive(Debug)]
pub struct Folder {
	path: PathBuf,
	lock_path: PathBuf,
	_lock: File,
}

impl Folder {
	/// Makes a folder of its own in `parent`, and removes those of processes that are gone.
	pub fn create(parent: &Path) -> io::Result<Self> {
		DirBuilder::new().recursive(true).mode(PRIVATE).create(parent)?;
		remove_abandoned(parent);

		loop {
			let name = format!("{:016x}", RandomState::new().hash_one(std::process::id()));
			let lock_path = parent.join(&name).with_extension(LOCK_EXTENSION);
			let lock = File::create(&lock_path)?;

			match lock.try_lock() {
				Ok(()) => {}

				// Another process found the file without a lock, and is about to remove it.
				Err(TryLockError::WouldBlock) => continue,
				Err(TryLockError::Error(error)) => return Err(error),
			}

			let path = parent.join(&name);
			DirBuilder::new().mode(PRIVATE).create(&path)?;

			return Ok(Self { path, lock_path, _lock: lock });
		}
	}

	pub fn path(&self) -> &Path {
		return &self.path;
	}
}

impl Drop for Folder {
	fn drop(&mut self) {
		remove(&self.path, &self.lock_path);
	}
}

/// Removes the folders whose process is gone, which nothing locks any more.
fn remove_abandoned(parent: &Path) {
	let Ok(entries) = fs::read_dir(parent) else {
		return;
	};

	for lock_path in entries.flatten().map(|entry| return entry.path()) {
		if lock_path.extension().is_none_or(|extension| return extension != LOCK_EXTENSION) {
			continue;
		}

		let is_abandoned = File::open(&lock_path).is_ok_and(|lock| return lock.try_lock().is_ok());

		if is_abandoned {
			remove(&lock_path.with_extension(""), &lock_path);
		}
	}
}

/// What cannot be removed stays for the next process.
fn remove(folder: &Path, lock_path: &Path) {
	let _ = fs::remove_dir_all(folder);

	if !folder.exists() {
		let _ = fs::remove_file(lock_path);
	}
}

#[cfg(test)]
mod tests {
	use super::Folder;
	use std::fs;
	use std::io;
	use tempfile::tempdir;

	#[test]
	fn a_folder_goes_with_its_process_and_the_next_one_removes_an_abandoned_one() -> io::Result<()> {
		let parent = tempdir()?;
		let abandoned = parent.path().join("abandoned");
		fs::create_dir(&abandoned)?;
		fs::write(abandoned.join("0.png"), "")?;
		fs::write(parent.path().join("abandoned.lock"), "")?;

		let first = Folder::create(parent.path())?;
		assert!(!abandoned.exists());

		let second = Folder::create(parent.path())?;
		assert!(first.path().exists(), "its process still runs");
		assert_ne!(first.path(), second.path());

		drop((first, second));
		assert_eq!(fs::read_dir(parent.path())?.count(), 0);

		return Ok(());
	}
}
