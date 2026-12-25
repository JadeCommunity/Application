use super::Draft;
use super::lock::Lock;
use serde::Deserialize;
use serde::Serialize;
use std::collections::HashMap;
use std::collections::HashSet;
use std::collections::hash_map::RandomState;
use std::fs;
use std::fs::DirBuilder;
use std::fs::File;
use std::fs::OpenOptions;
use std::hash::BuildHasher;
use std::io;
use std::io::ErrorKind;
use std::io::Write;
use std::os::unix::fs::DirBuilderExt;
use std::os::unix::fs::OpenOptionsExt;
use std::path::Path;
use std::path::PathBuf;
use std::time::SystemTime;

/// The extension of the file beside a folder that its process holds locked.
const LOCK_EXTENSION: &str = "lock";

/// The folder beside those of the processes with what no draft can be read from.
const DAMAGED: &str = "damaged";

const DRAFT_FILE: &str = "draft.json";

/// The file that takes the place of [`DRAFT_FILE`] once it is whole.
const NEXT_DRAFT_FILE: &str = "draft.json.next";

/// The version of the JSON. A file of another one is put aside, because it can hold what this one does not know.
const VERSION: u32 = 1;

/// Only the person reads what they wrote.
const PRIVATE_FOLDER: u32 = 0o700;
const PRIVATE_FILE: u32 = 0o600;

/// The drafts of this process, one folder for each.
#[derive(Debug)]
pub struct DraftFolder {
	path: PathBuf,
	damaged: PathBuf,
	lock: Lock,

	/// The names that the images of a draft have in its folder, by the files that they came from.
	images: HashMap<String, HashMap<PathBuf, String>>,
}

/// The JSON of a draft.
#[derive(Serialize, Deserialize)]
struct DraftFile {
	version: u32,

	#[serde(flatten)]
	draft: Draft,
}

impl DraftFolder {
	/// Takes the drafts in `parent` that belong to no process that runs. Those of several processes come together in one
	/// folder. Without any, it is a new one.
	pub fn claim(parent: &Path) -> io::Result<Self> {
		make_folder(parent)?;

		let mut abandoned = Vec::new();

		for entry in fs::read_dir(parent)? {
			let lock_path = entry?.path();

			if lock_path
				.extension()
				.is_some_and(|extension| return extension == LOCK_EXTENSION)
				&& let Some(lock) = Lock::take(lock_path.clone())?
			{
				abandoned.push(Self::new(parent, lock_path.with_extension(""), lock)?);
			}
		}

		let mut others = abandoned.into_iter();

		let Some(mut own) = others.next() else {
			return Self::create(parent);
		};

		for other in others {
			// What cannot be moved now stays for the next process.
			let _ = own.adopt(other);
		}

		return Ok(own);
	}

	fn create(parent: &Path) -> io::Result<Self> {
		loop {
			let path = parent.join(format!("{:016x}", RandomState::new().hash_one(std::process::id())));

			// Another process that starts now can take the file before this one has its lock.
			if let Some(lock) = Lock::take(path.with_extension(LOCK_EXTENSION))? {
				return Self::new(parent, path, lock);
			}
		}
	}

	fn new(parent: &Path, path: PathBuf, lock: Lock) -> io::Result<Self> {
		make_folder(&path)?;

		return Ok(Self { path, damaged: parent.join(DAMAGED), lock, images: HashMap::new() });
	}

	/// The drafts, with the paths of their images in this folder. What cannot be read is put aside, and never stops the
	/// others.
	pub fn read(&self) -> io::Result<Vec<Draft>> {
		let mut drafts = Vec::new();

		for entry in fs::read_dir(&self.path)? {
			let folder = entry?.path();

			match read_draft(&folder) {
				Ok(Some(draft)) => drafts.push(draft),

				// A process ended before the first text was there, or while it removed the draft.
				Ok(None) => {
					let _ = fs::remove_dir_all(&folder);
				}

				// One that cannot be moved either stays where it is.
				Err(_) => {
					let _ = self.put_aside(&folder);
				}
			}
		}

		return Ok(drafts);
	}

	/// Replaces a draft as a whole. When it fails, the last one is still there.
	pub fn write(&mut self, draft: &Draft) -> io::Result<()> {
		let folder = self.folder_of(&draft.identifier)?;
		make_folder(&folder)?;

		let held = self.images.remove(&draft.identifier).unwrap_or_default();
		let mut names = HashMap::with_capacity(draft.images.len());
		let mut stored = draft.clone();
		stored.images.clear();

		for image in &draft.images {
			let name = match held.get(&image.file) {
				Some(name) => Some(name.clone()),
				None => keep_image(&image.file, &folder)?,
			};

			// The text counts more than an image whose file is gone.
			let Some(name) = name else {
				continue;
			};

			let mut image_in_folder = image.clone();
			image_in_folder.file = PathBuf::from(&name);
			stored.images.push(image_in_folder);
			names.insert(image.file.clone(), name);
		}

		let json = serde_json::to_vec(&DraftFile { version: VERSION, draft: stored })?;
		replace(&folder, &json)?;
		remove_others(&folder, &names.values().map(String::as_str).collect());
		self.images.insert(draft.identifier.clone(), names);

		return Ok(());
	}

	pub fn remove(&mut self, identifier: &str) -> io::Result<()> {
		let folder = self.folder_of(identifier)?;
		self.images.remove(identifier);

		// Without this file the rest is no draft, also when the process ends before it is gone.
		if let Err(error) = fs::remove_file(folder.join(DRAFT_FILE))
			&& error.kind() != ErrorKind::NotFound
		{
			return Err(error);
		}

		return match fs::remove_dir_all(folder) {
			Err(error) if error.kind() != ErrorKind::NotFound => Err(error),
			_ => Ok(()),
		};
	}

	/// Takes the drafts of a process that ended. When both have one for the same session, the person gets both texts.
	fn adopt(&mut self, other: Self) -> io::Result<()> {
		for draft in other.read()? {
			let from = other.folder_of(&draft.identifier)?;
			let to = self.folder_of(&draft.identifier)?;

			let Some(own) = read_draft(&to).ok().flatten() else {
				let _ = fs::remove_dir_all(&to);
				fs::rename(&from, &to)?;

				continue;
			};

			let joined = if written_at(&from)? < written_at(&to)? { draft.join(own) } else { own.join(draft) };
			self.write(&joined)?;
			fs::remove_dir_all(&from)?;
		}

		fs::remove_dir_all(&other.path)?;

		return other.lock.remove();
	}

	fn put_aside(&self, folder: &Path) -> io::Result<()> {
		make_folder(&self.damaged)?;

		let name = folder.file_name().unwrap_or_default().to_string_lossy();
		let mut target = self.damaged.join(&*name);

		for number in 1.. {
			if !target.exists() {
				break;
			}

			target = self.damaged.join(format!("{name}-{number}"));
		}

		return fs::rename(folder, target);
	}

	/// The host gives the identifiers of the sessions, so one never leads out of the folder.
	fn folder_of(&self, identifier: &str) -> io::Result<PathBuf> {
		let is_name = (1..=128).contains(&identifier.len())
			&& identifier
				.bytes()
				.all(|byte| return byte.is_ascii_alphanumeric() || byte == b'-' || byte == b'_');

		if !is_name {
			return Err(io::Error::new(
				ErrorKind::InvalidInput,
				"the identifier of the session is no name of a folder",
			));
		}

		return Ok(self.path.join(identifier));
	}
}

fn make_folder(path: &Path) -> io::Result<()> {
	return DirBuilder::new().recursive(true).mode(PRIVATE_FOLDER).create(path);
}

/// The draft in `folder`, or `None` when it has none.
fn read_draft(folder: &Path) -> io::Result<Option<Draft>> {
	let json = match fs::read(folder.join(DRAFT_FILE)) {
		Ok(json) => json,
		Err(error) if error.kind() == ErrorKind::NotFound => return Ok(None),
		Err(error) => return Err(error),
	};

	let DraftFile { version, mut draft } = serde_json::from_slice(&json)?;
	let is_own = folder.file_name().is_some_and(|name| return name == draft.identifier.as_str());

	if version != VERSION || !is_own {
		return Err(ErrorKind::InvalidData.into());
	}

	for image in &mut draft.images {
		// Only the name counts, so that a changed file cannot name another one of the computer.
		image.file = folder.join(image.file.file_name().unwrap_or_default());
	}

	return Ok(Some(draft));
}

fn written_at(folder: &Path) -> io::Result<SystemTime> {
	return fs::metadata(folder.join(DRAFT_FILE))?.modified();
}

/// Puts the image `file` into `folder` under a name that nothing there has. `None` when the file is gone.
fn keep_image(file: &Path, folder: &Path) -> io::Result<Option<String>> {
	let extension = file.extension().unwrap_or_default().to_string_lossy();

	for number in 0_u64.. {
		let name = format!("{number}.{extension}");
		let target = folder.join(&name);

		match share_file(file, &target) {
			Ok(()) => {
				File::open(&target)?.sync_all()?;

				return Ok(Some(name));
			}
			Err(error) if error.kind() == ErrorKind::AlreadyExists => {}
			Err(error) if error.kind() == ErrorKind::NotFound && !file.exists() => return Ok(None),
			Err(error) => return Err(error),
		}
	}

	return Ok(None);
}

/// Gives a file a second name, which takes no room. On another disk it becomes a copy. The file never changes, so both stay
/// the same.
///
/// # Errors
///
/// Fails with `AlreadyExists` when `target` is there.
pub fn share_file(file: &Path, target: &Path) -> io::Result<()> {
	let Err(error) = fs::hard_link(file, target) else {
		return Ok(());
	};

	if matches!(error.kind(), ErrorKind::AlreadyExists | ErrorKind::NotFound) {
		return Err(error);
	}

	let mut copy = OpenOptions::new()
		.create_new(true)
		.write(true)
		.mode(PRIVATE_FILE)
		.open(target)?;
	let copied = File::open(file).and_then(|mut source| return io::copy(&mut source, &mut copy));

	if let Err(error) = copied {
		let _ = fs::remove_file(target);

		return Err(error);
	}

	return Ok(());
}

/// Puts the JSON in its place once it is whole on the disk.
fn replace(folder: &Path, json: &[u8]) -> io::Result<()> {
	let next = folder.join(NEXT_DRAFT_FILE);
	let mut file = OpenOptions::new()
		.create(true)
		.truncate(true)
		.write(true)
		.mode(PRIVATE_FILE)
		.open(&next)?;

	file.write_all(json)?;
	file.sync_all()?;
	fs::rename(next, folder.join(DRAFT_FILE))?;

	return File::open(folder)?.sync_all();
}

/// Removes the images that the draft does not have any more. One that cannot be removed goes the next time.
fn remove_others(folder: &Path, images: &HashSet<&str>) {
	let Ok(entries) = fs::read_dir(folder) else {
		return;
	};

	for entry in entries.flatten() {
		let name = entry.file_name();
		let is_kept = name == DRAFT_FILE || name.to_str().is_some_and(|name| return images.contains(name));

		if !is_kept {
			let _ = fs::remove_file(entry.path());
		}
	}
}
