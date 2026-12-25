//! What becomes of the images that a person adds, with the program of the system that converts them.

use super::ImageFile;
use super::ImageFiles;
use super::ImageRefusal;
use super::MessageImage;
use base64::Engine;
use base64::prelude::BASE64_STANDARD;
use jade_protocol::ImageMediaType;
use jade_protocol::PromptImage;
use nsh_core::image::rgba_png;
use std::error::Error;
use std::fs;
use std::path::PathBuf;
use tempfile::TempDir;
use tempfile::tempdir;

type TestResult = Result<(), Box<dyn Error>>;

fn files() -> Result<(TempDir, ImageFiles), Box<dyn Error>> {
	let folder = tempdir()?;
	let files = ImageFiles::new(folder.path().join("images"));

	return Ok((folder, files));
}

/// A PNG that is as large as its pixels, because nothing in it is compressed.
fn png(width: u32, height: u32) -> Vec<u8> {
	let pixels: Vec<u8> = (0..width * height)
		.flat_map(|pixel| {
			let [low, middle, high, _] = pixel.wrapping_mul(2_654_435_761).to_le_bytes();

			return [low, middle, high, u8::MAX];
		})
		.collect();

	return rgba_png(width, height, &pixels);
}

/// A black BMP, which no agent takes. Its width is a multiple of 4, as its rows are.
fn bmp(width: u32, height: u32) -> Vec<u8> {
	const HEADERS: u32 = 54;

	let length = width * height * 3;
	let mut bytes = b"BM".to_vec();

	for number in [HEADERS + length, 0, HEADERS, 40, width, height, 0x0018_0001, 0, length, 0, 0, 0, 0] {
		bytes.extend(number.to_le_bytes());
	}

	bytes.resize((HEADERS + length) as usize, 0);

	return bytes;
}

fn paths(images: &[ImageFile]) -> Vec<PathBuf> {
	return images.iter().map(|image| return image.path.clone()).collect();
}

#[tokio::test]
async fn an_image_that_a_host_takes_goes_into_a_prompt_as_it_is() -> TestResult {
	let (_folder, files) = files()?;
	let bytes = png(4, 3);
	let image = files.add(bytes.clone()).await?;

	assert_eq!((image.media_type.clone(), image.width, image.height), (ImageMediaType::Png, 4, 3));

	let sent = files.read(&image.path).await?;
	assert_eq!(BASE64_STANDARD.decode(sent.data)?, bytes);

	files.forget(vec![image.path.clone()]).await;
	assert!(!image.path.exists());
	assert_eq!(files.read(&image.path).await, Err(ImageRefusal::Unreadable));

	return Ok(());
}

#[tokio::test]
async fn a_file_of_the_person_stays_as_it_is_and_only_an_image_is_added() -> TestResult {
	let (folder, files) = files()?;
	let picture = folder.path().join("picture.txt");
	let text = folder.path().join("text.png");
	fs::write(&picture, png(4, 3))?;
	fs::write(&text, "not an image")?;

	let image = files.add_file(picture.clone()).await?;
	assert_ne!(image.path, picture);
	assert!(picture.exists());

	assert_eq!(files.add_file(text).await, Err(ImageRefusal::NotImage));
	assert_eq!(files.add_file(folder.path().to_owned()).await, Err(ImageRefusal::NotImage));
	assert_eq!(files.add_file(folder.path().join("nothing")).await, Err(ImageRefusal::Unreadable));

	// TSX names a file for a prompt, and no other one than those that were added.
	assert_eq!(files.read(&picture).await, Err(ImageRefusal::Unreadable));

	return Ok(());
}

#[tokio::test]
async fn images_that_fit_and_that_the_model_takes_do_not_change() -> TestResult {
	let (_folder, files) = files()?;
	let images = [files.add(png(4, 3)).await?, files.add(png(8, 6)).await?];

	let (fitted, fit) = files.fit(&paths(&images), &[ImageMediaType::Png]).await;

	assert!(fit);
	assert_eq!(fitted, images);

	return Ok(());
}

#[tokio::test]
async fn an_image_of_a_conversation_is_in_a_file_once_the_host_sent_it() -> TestResult {
	let (_folder, files) = files()?;
	let image = MessageImage { session: "session".to_owned(), image: "image".to_owned() };
	let bytes = png(4, 3);

	assert_eq!(files.held(&image), None);

	let sent = PromptImage { media_type: ImageMediaType::Png, data: BASE64_STANDARD.encode(&bytes) };
	let path = files.hold(image.clone(), sent).await?;

	assert_eq!(files.held(&image), Some(path.clone()));
	assert_eq!(fs::read(&path)?, bytes);
	assert!(files.has(&path));
	assert!(!files.has(&path.with_file_name("other.png")));

	return Ok(());
}

/// The system converts these.
#[cfg(target_os = "macos")]
mod converted {
	use super::TestResult;
	use super::bmp;
	use super::files;
	use super::paths;
	use super::png;
	use crate::images::ImageFile;
	use jade_protocol::ImageMediaType;
	use jade_protocol::MAXIMUM_IMAGE_LENGTH;
	use jade_protocol::MAXIMUM_PROMPT_LENGTH;

	#[tokio::test]
	async fn an_image_of_another_type_becomes_a_png() -> TestResult {
		let (_folder, files) = files()?;
		let image = files.add(bmp(40, 30)).await?;

		assert_eq!((image.media_type, image.width, image.height), (ImageMediaType::Png, 40, 30));

		return Ok(());
	}

	#[tokio::test]
	async fn an_image_that_is_too_large_becomes_one_that_a_host_takes() -> TestResult {
		let (_folder, files) = files()?;
		let bytes = png(2400, 1600);
		assert!(bytes.len() > MAXIMUM_IMAGE_LENGTH);

		let image = files.add(bytes).await?;

		assert!(image.length <= MAXIMUM_IMAGE_LENGTH);
		assert_eq!((image.width, image.height), (2400, 1600), "it keeps its pixels when a JPEG of them fits");

		return Ok(());
	}

	#[tokio::test]
	async fn a_type_that_the_model_does_not_take_becomes_one_that_it_takes() -> TestResult {
		let (_folder, files) = files()?;
		let image = files.add(png(40, 30)).await?;

		let (fitted, fit) = files.fit(&paths(&[image]), &[ImageMediaType::Jpeg]).await;

		assert!(fit);
		assert_eq!(fitted[0].media_type, ImageMediaType::Jpeg);

		return Ok(());
	}

	#[tokio::test]
	async fn images_that_are_too_long_together_get_smaller() -> TestResult {
		let (_folder, files) = files()?;
		let mut images = Vec::new();

		for _ in 0..3 {
			images.push(files.add(png(1600, 1200)).await?);
		}

		let taken = [ImageMediaType::Png, ImageMediaType::Jpeg];
		let (fitted, fit) = files.fit(&paths(&images), &taken).await;
		let length: usize = fitted.iter().map(ImageFile::length_in_prompt).sum();

		assert!(fit);
		assert_eq!(fitted.len(), 3);
		assert!(length < MAXIMUM_PROMPT_LENGTH);

		return Ok(());
	}
}

/// No system but macOS has a program for it.
#[cfg(not(target_os = "macos"))]
#[tokio::test]
async fn an_image_of_another_type_is_refused_where_the_system_converts_none() -> TestResult {
	let (_folder, files) = files()?;

	assert_eq!(files.add(bmp(40, 30)).await, Err(ImageRefusal::NotConverted));

	return Ok(());
}
