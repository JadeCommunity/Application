use crate::process_folder::ProcessFolder;
use crate::process_folder::make_private_folder;
use std::io;
use std::path::Path;

/// The folder of the images of this process, which goes with it.
#[derive(Debug)]
pub struct Folder(ProcessFolder);

impl Folder {
	/// Makes a folder in `parent`, and removes those of processes that ended without doing it.
	pub fn create(parent: &Path) -> io::Result<Self> {
		make_private_folder(parent)?;

		for abandoned in ProcessFolder::take_abandoned(parent)?.flatten() {
			// What cannot be removed stays for the next process.
			let _ = abandoned.remove();
		}

		return Ok(Self(ProcessFolder::create(parent)?));
	}

	pub fn path(&self) -> &Path {
		return self.0.path();
	}
}

impl Drop for Folder {
	fn drop(&mut self) {
		let _ = self.0.remove();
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
