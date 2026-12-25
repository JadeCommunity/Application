use super::plain::Plain;
use super::request::LocalFailure;
use super::request::RequestFailure;
use super::request::RequestOutcome;
use crate::images::ImageFile;
use crate::images::ImageFiles;
use crate::images::ImageRefusal;
use base64::Engine;
use base64::prelude::BASE64_STANDARD;
use nsh_core::access::file_url_path;
use nsh_core::prelude::JsObject;
use nsh_core::prelude::PropEnum;
use nsh_core::prelude::set_clipboard_image;
use std::fs;
use std::path::PathBuf;
use tokio::task::spawn_blocking;

/// An image that the person added, which waits for a prompt.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
pub struct HostImage {
	/// What `Image` shows it from, and what names it to `sendPrompt`.
	pub file: String,

	/// Such as `image/png`.
	pub media_type: String,

	/// The width in pixels, as a viewer shows it.
	pub width: u32,

	/// The height in pixels, as a viewer shows it.
	pub height: u32,
}

/// What came of adding an image.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
#[prop(tag = "kind")]
pub enum ImageOutcome {
	Added {
		image: HostImage,

		/// The name of its file. An image of the clipboard has none.
		#[prop(skip_none)]
		name: Option<String>,
	},

	Refused {
		reason: HostImageRefusal,

		#[prop(skip_none)]
		name: Option<String>,
	},
}

/// Why an image was not added.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, PropEnum)]
pub enum HostImageRefusal {
	#[default]
	NotImage,

	/// It is gone, or the person may not read it.
	Unreadable,

	/// No host takes its type, and this system cannot convert it.
	NotConverted,

	/// It is too large, and this system cannot make it small enough.
	TooLarge,
}

/// The images of a prompt, made to fit.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
pub struct FittedImages {
	/// In the order in which they were given. One that this system cannot convert is as it was.
	pub images: Vec<HostImage>,

	/// Whether they fit in one prompt together.
	pub fit: bool,
}

/// What came of asking for an image of a conversation.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
#[prop(tag = "kind")]
pub enum MessageImageOutcome {
	Done {
		/// What `Image` shows it from. It can go away later, to make room for others, and asking again brings it back.
		file: String,
	},

	Failed {
		failure: Plain<RequestFailure>,
	},
}

/// Adds `files`, one after the other. The system names them as URLs, and its dialog as paths.
pub async fn add_files(images: &ImageFiles, files: Vec<String>) -> Vec<ImageOutcome> {
	let mut outcomes = Vec::with_capacity(files.len());

	for file in files {
		let path = file_url_path(&file).unwrap_or_else(|| return PathBuf::from(file));
		let name = path.file_name().map(|name| return name.to_string_lossy().into_owned());

		outcomes.push(ImageOutcome::new(images.add_file(path).await, name));
	}

	return outcomes;
}

/// Puts an image on the clipboard, from its file.
// NSH runs the tasks of an engine on the thread of the engine, so they hold what cannot leave it.
#[allow(clippy::future_not_send)]
pub async fn copy(images: &ImageFiles, file: String) -> RequestOutcome {
	let path = PathBuf::from(file);
	let media_type = match path.extension().and_then(|extension| return extension.to_str()) {
		Some("jpg") => "image/jpeg",
		Some("gif") => "image/gif",
		Some("webp") => "image/webp",
		_ => "image/png",
	};

	if !images.has(&path) {
		return gone();
	}

	// NSH takes an image for the clipboard only as a text.
	let read = spawn_blocking(move || {
		return fs::read(path)
			.map(|bytes| return format!("data:{media_type};base64,{}", BASE64_STANDARD.encode(bytes)));
	});

	let Ok(Ok(source)) = read.await else {
		return gone();
	};

	set_clipboard_image(source);

	return RequestOutcome::Done;
}

/// Writes an image into the file `destination`, which the person chose.
pub async fn save(images: &ImageFiles, file: String, destination: String) -> RequestOutcome {
	let path = PathBuf::from(file);

	if !images.has(&path) {
		return gone();
	}

	let copied = spawn_blocking(move || return fs::copy(path, destination)).await;

	return match copied {
		Ok(Ok(_)) => RequestOutcome::Done,
		Ok(Err(error)) => other(error.to_string()),
		Err(error) => other(error.to_string()),
	};
}

/// The file made room for others, and asking for the image again brings it back.
fn gone() -> RequestOutcome {
	return Err(LocalFailure::ImageNotFound.into()).into();
}

fn other(message: String) -> RequestOutcome {
	return Err(LocalFailure::Other { message }.into()).into();
}

impl ImageOutcome {
	#[must_use]
	pub fn new(added: Result<ImageFile, ImageRefusal>, name: Option<String>) -> Self {
		return match added {
			Ok(image) => Self::Added { image: HostImage::from(&image), name },
			Err(refusal) => Self::Refused { reason: HostImageRefusal::from(refusal), name },
		};
	}
}

impl From<&ImageFile> for HostImage {
	fn from(image: &ImageFile) -> Self {
		return Self {
			file: image.path.display().to_string(),
			media_type: image.media_type.to_string(),
			width: image.width,
			height: image.height,
		};
	}
}

impl From<ImageRefusal> for HostImageRefusal {
	fn from(refusal: ImageRefusal) -> Self {
		return match refusal {
			ImageRefusal::NotImage => Self::NotImage,
			ImageRefusal::Unreadable => Self::Unreadable,
			ImageRefusal::NotConverted => Self::NotConverted,
			ImageRefusal::TooLarge => Self::TooLarge,
		};
	}
}

impl From<Result<PathBuf, RequestFailure>> for MessageImageOutcome {
	fn from(read: Result<PathBuf, RequestFailure>) -> Self {
		return match read {
			Ok(path) => Self::Done { file: path.display().to_string() },
			Err(failure) => Self::Failed { failure: Plain(failure) },
		};
	}
}
