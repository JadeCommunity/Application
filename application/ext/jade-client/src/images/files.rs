use super::convert::convert;
use super::file::ImageFile;
use super::folder::Folder;
use super::header::Format;
use super::header::Header;
use super::held::HeldImages;
use super::plan::Target;
use super::plan::smaller_target;
use super::plan::targets;
use super::refusal::ImageRefusal;
use crate::drafts::share_file;
use base64::Engine;
use base64::prelude::BASE64_STANDARD;
use jade_protocol::ImageMediaType;
use jade_protocol::MAXIMUM_IMAGE_LENGTH;
use jade_protocol::MAXIMUM_PROMPT_LENGTH;
use jade_protocol::PromptImage;
use std::collections::HashMap;
use std::fs;
use std::io;
use std::io::ErrorKind;
use std::path::Path;
use std::path::PathBuf;
use std::sync::Mutex;
use std::sync::MutexGuard;
use std::sync::PoisonError;
use std::sync::atomic::AtomicU64;
use std::sync::atomic::Ordering;
use tokio::sync::OnceCell;
use tokio::task::spawn_blocking;

/// The types that the protocol knows, which is what an image becomes before anything asks what the model takes.
const KNOWN: [ImageMediaType; 4] =
	[ImageMediaType::Png, ImageMediaType::Jpeg, ImageMediaType::Gif, ImageMediaType::Webp];

/// The largest file that is read, to be made smaller.
const MAXIMUM_SOURCE_LENGTH: u64 = 128 * 1024 * 1024;

/// What the images of a prompt can take together, which leaves 1 MiB to its text.
const MAXIMUM_IMAGES_LENGTH: usize = MAXIMUM_PROMPT_LENGTH - 1024 * 1024;

/// How many bytes of images from a host stay in files.
const MAXIMUM_HELD_LENGTH: usize = 256 * 1024 * 1024;

/// What names an image of a conversation.
#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub struct MessageImage {
	pub session: String,
	pub image: String,
}

/// The files of the images that this process shows. They go when it ends.
#[derive(Debug)]
pub struct ImageFiles {
	parent: PathBuf,
	folder: OnceCell<Folder>,
	next: AtomicU64,

	/// The images that the person added, by their files. Nothing else can go into a prompt.
	added: Mutex<HashMap<PathBuf, ImageFile>>,

	held: Mutex<HeldImages>,
}

impl ImageFiles {
	/// The files are in a folder of their own in `parent`, which is made for the first one.
	pub fn new(parent: PathBuf) -> Self {
		return Self {
			parent,
			folder: OnceCell::new(),
			next: AtomicU64::new(0),
			added: Mutex::default(),
			held: Mutex::new(HeldImages::new(MAXIMUM_HELD_LENGTH)),
		};
	}

	/// Adds the image of a file of the person, which stays as it is.
	///
	/// # Errors
	///
	/// Fails for what is not an image, and for one that cannot become an image that a host takes.
	pub async fn add_file(&self, path: PathBuf) -> Result<ImageFile, ImageRefusal> {
		let bytes = blocking(move || return read_source(&path)).await?;

		return self.add(bytes).await;
	}

	/// Adds an image, such as one of the clipboard.
	///
	/// # Errors
	///
	/// As in [`Self::add_file`].
	pub async fn add(&self, bytes: Vec<u8>) -> Result<ImageFile, ImageRefusal> {
		let header = Header::read(&bytes).ok_or(ImageRefusal::NotImage)?;

		if let Format::Known(media_type) = &header.format
			&& bytes.len() <= MAXIMUM_IMAGE_LENGTH
		{
			let image = ImageFile {
				path: self.new_path(media_type).await?,
				media_type: media_type.clone(),
				length: bytes.len(),
				width: header.width,
				height: header.height,
			};

			write(image.path.clone(), bytes).await?;

			return Ok(self.keep(image));
		}

		let source = self.new_source_path().await?;
		write(source.clone(), bytes).await?;

		let converted = self.convert_to_one_of(&source, &targets(&header, &KNOWN)).await;
		remove(vec![source]).await;

		return converted.map(|image| return self.keep(image));
	}

	/// Adds an image that was added before, from the file where a draft kept it. That file stays. When this process cannot
	/// have a file of its own for the image, it uses that of the draft. `None` when that one is gone.
	pub async fn add_kept(
		&self,
		path: PathBuf,
		media_type: ImageMediaType,
		(width, height): (u32, u32),
	) -> Option<ImageFile> {
		let target = self.new_path(&media_type).await.ok();

		let (path, length) = spawn_blocking(move || {
			let length = match fs::metadata(&path) {
				Ok(metadata) => metadata.len(),
				Err(error) if error.kind() == ErrorKind::NotFound => return None,
				// It can be there still, and sending it says when it cannot be read.
				Err(_) => 0,
			};

			let shared = target.filter(|target| return share_file(&path, target).is_ok());

			return Some((shared.unwrap_or(path), length));
		})
		.await
		.ok()??;

		let length = usize::try_from(length).unwrap_or(usize::MAX);

		return Some(self.keep(ImageFile { path, media_type, length, width, height }));
	}

	/// Makes the images `paths` fit in a prompt for a model that takes `taken`, and says whether they fit together. An image
	/// that cannot become one that the model takes stays as it is, and one that was not added is left out.
	pub async fn fit(&self, paths: &[PathBuf], taken: &[ImageMediaType]) -> (Vec<ImageFile>, bool) {
		let mut images = self.find(paths);

		for image in &mut images {
			if !taken.contains(&image.media_type)
				&& let Ok(converted) = self.convert_to_one_of(&image.path, &targets(&image.header(), taken)).await
			{
				*image = self.keep(converted);
			}
		}

		while total(&images) > MAXIMUM_IMAGES_LENGTH {
			let Some((image, target)) = images
				.iter_mut()
				.filter_map(|image| {
					let target = smaller_target(image.side(), &image.media_type, taken)?;

					return Some((image, target));
				})
				.max_by_key(|(image, _)| return image.length)
			else {
				return (images, false);
			};

			let Ok(converted) = self.convert_to_one_of(&image.path, &[target]).await else {
				return (images, false);
			};

			*image = self.keep(converted);
		}

		return (images, true);
	}

	/// The image `path` for a prompt.
	///
	/// # Errors
	///
	/// Fails when the image was not added, or when its file is gone.
	pub async fn read(&self, path: &Path) -> Result<PromptImage, ImageRefusal> {
		let image = self.find(&[path.to_owned()]).pop().ok_or(ImageRefusal::Unreadable)?;

		return blocking(move || {
			let bytes = fs::read(&image.path).map_err(|_| return ImageRefusal::Unreadable)?;

			return Ok(PromptImage { media_type: image.media_type, data: BASE64_STANDARD.encode(bytes) });
		})
		.await;
	}

	/// Removes images that the person added, once no prompt needs them. The file of a draft goes with that draft.
	pub async fn forget(&self, paths: Vec<PathBuf>) {
		let forgotten: Vec<PathBuf> = {
			let mut added = lock(&self.added);

			paths
				.into_iter()
				.filter(|path| return added.remove(path).is_some() && self.is_own(path))
				.collect()
		};

		remove(forgotten).await;
	}

	/// The file of an image of a conversation, when it is still there.
	pub fn held(&self, image: &MessageImage) -> Option<PathBuf> {
		return lock(&self.held).find(image).filter(|path| return path.exists());
	}

	/// Keeps an image of a conversation that the host sent, and gives its file.
	///
	/// # Errors
	///
	/// Fails when the host sent no base64, or when the file cannot be written.
	pub async fn hold(&self, image: MessageImage, sent: PromptImage) -> Result<PathBuf, ImageRefusal> {
		let path = self.new_path(&sent.media_type).await?;
		let bytes = blocking(move || {
			return BASE64_STANDARD.decode(sent.data).map_err(|_| return ImageRefusal::NotImage);
		})
		.await?;

		let length = bytes.len();
		write(path.clone(), bytes).await?;

		let removed = lock(&self.held).insert(image, path.clone(), length);
		remove(removed).await;

		return Ok(path);
	}

	/// Whether `path` is a file of an image that this process shows.
	pub fn has(&self, path: &Path) -> bool {
		let is_shown = self.is_own(path) || lock(&self.added).contains_key(path);

		return is_shown && path.is_file();
	}

	/// Whether `path` is in the folder of this process.
	fn is_own(&self, path: &Path) -> bool {
		return self
			.folder
			.get()
			.is_some_and(|folder| return path.parent() == Some(folder.path()));
	}

	/// The first of `targets` that the system makes of `source` and that a host takes.
	async fn convert_to_one_of(&self, source: &Path, targets: &[Target]) -> Result<ImageFile, ImageRefusal> {
		let mut refusal = ImageRefusal::NotConverted;

		for target in targets {
			let path = self.new_path(&target.media_type).await?;

			if convert(source, &path, target).await.is_err() {
				remove(vec![path]).await;

				continue;
			}

			let read_path = path.clone();
			let read = blocking(move || {
				let bytes = fs::read(read_path).map_err(|_| return ImageRefusal::Unreadable)?;

				return Ok((Header::read(&bytes), bytes.len()));
			})
			.await?;

			if let (Some(header), length @ 0..=MAXIMUM_IMAGE_LENGTH) = read {
				return Ok(ImageFile {
					path,
					media_type: target.media_type.clone(),
					length,
					width: header.width,
					height: header.height,
				});
			}

			refusal = ImageRefusal::TooLarge;
			remove(vec![path]).await;
		}

		return Err(refusal);
	}

	fn find(&self, paths: &[PathBuf]) -> Vec<ImageFile> {
		let added = lock(&self.added);

		return paths.iter().filter_map(|path| return added.get(path).cloned()).collect();
	}

	fn keep(&self, image: ImageFile) -> ImageFile {
		lock(&self.added).insert(image.path.clone(), image.clone());

		return image;
	}

	/// The path of a new file, whose name no other image of this process ever has.
	async fn new_path(&self, media_type: &ImageMediaType) -> Result<PathBuf, ImageRefusal> {
		let extension = match media_type {
			ImageMediaType::Jpeg => "jpg",
			ImageMediaType::Gif => "gif",
			ImageMediaType::Webp => "webp",
			ImageMediaType::Png | ImageMediaType::Unknown(_) => "png",
		};

		return self.new_path_with(extension).await;
	}

	/// The path of a new file for an image as it came, until it is another one.
	async fn new_source_path(&self) -> Result<PathBuf, ImageRefusal> {
		return self.new_path_with("source").await;
	}

	async fn new_path_with(&self, extension: &str) -> Result<PathBuf, ImageRefusal> {
		let folder = self
			.folder
			.get_or_try_init(|| async {
				let parent = self.parent.clone();

				return blocking(move || return Folder::create(&parent).map_err(unreadable)).await;
			})
			.await?;

		let number = self.next.fetch_add(1, Ordering::Relaxed);

		return Ok(folder.path().join(format!("{number}.{extension}")));
	}
}

impl ImageFile {
	/// What its file says.
	fn header(&self) -> Header {
		return Header { format: Format::Known(self.media_type.clone()), width: self.width, height: self.height };
	}
}

fn total(images: &[ImageFile]) -> usize {
	return images.iter().map(ImageFile::length_in_prompt).sum();
}

/// Reads a file that the person chose. A device or a pipe could go on without end.
fn read_source(path: &Path) -> Result<Vec<u8>, ImageRefusal> {
	let metadata = fs::metadata(path).map_err(unreadable)?;

	if !metadata.is_file() {
		return Err(ImageRefusal::NotImage);
	}

	if metadata.len() > MAXIMUM_SOURCE_LENGTH {
		return Err(ImageRefusal::TooLarge);
	}

	return fs::read(path).map_err(unreadable);
}

async fn write(path: PathBuf, bytes: Vec<u8>) -> Result<(), ImageRefusal> {
	return blocking(move || return fs::write(path, bytes).map_err(unreadable)).await;
}

/// Removes files. One that cannot be removed goes with the folder.
async fn remove(paths: Vec<PathBuf>) {
	if paths.is_empty() {
		return;
	}

	let _ = blocking(move || {
		for path in paths {
			let _ = fs::remove_file(path);
		}

		return Ok(());
	})
	.await;
}

/// Runs what waits for the disk away from the engine.
async fn blocking<T>(work: impl FnOnce() -> Result<T, ImageRefusal> + Send + 'static) -> Result<T, ImageRefusal>
where
	T: Send + 'static,
{
	return spawn_blocking(work).await.unwrap_or(Err(ImageRefusal::Unreadable));
}

fn unreadable(_: io::Error) -> ImageRefusal {
	return ImageRefusal::Unreadable;
}

/// What a panic left in the middle is still a list of files.
fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
	return mutex.lock().unwrap_or_else(PoisonError::into_inner);
}
