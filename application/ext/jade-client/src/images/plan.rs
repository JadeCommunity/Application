//! What an image can become, in the order in which it is tried.

use super::header::Format;
use super::header::Header;
use jade_protocol::ImageMediaType;

/// The sides that a large image is made smaller to, in pixels. The models look at less than the last one, so that a text in
/// a screenshot stays as readable to them as it was.
const SIDES: [u32; 2] = [4096, 2048];

/// The side of the images of a prompt that has too many of them.
const SMALLEST_SIDE: u32 = 1568;

/// What the system makes of an image.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Target {
	pub media_type: ImageMediaType,

	/// The longest side in pixels, for one that gets smaller.
	pub side: Option<u32>,
}

/// What an image can become so that a host takes it, the nearest to what it is first. `taken` are the types that the model
/// takes.
pub fn targets(header: &Header, taken: &[ImageMediaType]) -> Vec<Target> {
	let side = header.width.max(header.height);

	// A photo as a PNG is several times larger, and shows nothing more. A text in a screenshot gets blurred edges as a JPEG.
	let media_types = match header.format {
		Format::Photo | Format::Known(ImageMediaType::Jpeg) => [ImageMediaType::Jpeg, ImageMediaType::Png],
		Format::Exact | Format::Known(_) => [ImageMediaType::Png, ImageMediaType::Jpeg],
	};

	let whole = media_types.map(|media_type| return Target { media_type, side: None });
	let smaller = SIDES.into_iter().filter(|smaller| return *smaller < side).flat_map(|side| {
		return [ImageMediaType::Jpeg, ImageMediaType::Png]
			.map(|media_type| return Target { media_type, side: Some(side) });
	});

	return whole
		.into_iter()
		.chain(smaller)
		.filter(|target| return taken.contains(&target.media_type))
		.collect();
}

/// What an image of a prompt that is too long becomes, or nothing for one that cannot get smaller and stay readable.
pub fn smaller_target(side: u32, media_type: &ImageMediaType, taken: &[ImageMediaType]) -> Option<Target> {
	let takes_jpeg = taken.contains(&ImageMediaType::Jpeg);
	let next = SIDES.into_iter().chain([SMALLEST_SIDE]).find(|smaller| return *smaller < side);

	if takes_jpeg {
		// As a JPEG a small image can still take less.
		let is_done = next.is_none() && *media_type == ImageMediaType::Jpeg;

		return (!is_done).then_some(Target { media_type: ImageMediaType::Jpeg, side: next });
	}

	return next
		.filter(|_| return taken.contains(&ImageMediaType::Png))
		.map(|side| return Target { media_type: ImageMediaType::Png, side: Some(side) });
}

#[cfg(test)]
mod tests {
	use super::Target;
	use super::smaller_target;
	use super::targets;
	use crate::images::header::Format;
	use crate::images::header::Header;
	use jade_protocol::ImageMediaType::Jpeg;
	use jade_protocol::ImageMediaType::Png;

	const fn image(format: Format, side: u32) -> Header {
		return Header { format, width: side, height: 100 };
	}

	const fn target(media_type: jade_protocol::ImageMediaType, side: Option<u32>) -> Target {
		return Target { media_type, side };
	}

	#[test]
	fn a_photo_becomes_a_jpeg_and_a_screenshot_a_png() {
		assert_eq!(targets(&image(Format::Photo, 1000), &[Png, Jpeg]), [target(Jpeg, None), target(Png, None)]);

		assert_eq!(targets(&image(Format::Exact, 1000), &[Png, Jpeg]), [target(Png, None), target(Jpeg, None)]);
	}

	#[test]
	fn a_large_image_gets_smaller_when_no_whole_one_fits() {
		assert_eq!(
			targets(&image(Format::Known(Jpeg), 5000), &[Jpeg]),
			[target(Jpeg, None), target(Jpeg, Some(4096)), target(Jpeg, Some(2048))]
		);

		assert_eq!(targets(&image(Format::Exact, 5000), &[]), []);
	}

	#[test]
	fn the_images_of_a_long_prompt_get_smaller_until_they_would_not_be_readable() {
		let taken = [Png, Jpeg];

		assert_eq!(smaller_target(5000, &Png, &taken), Some(target(Jpeg, Some(4096))));
		assert_eq!(smaller_target(2048, &Jpeg, &taken), Some(target(Jpeg, Some(1568))));
		assert_eq!(smaller_target(800, &Png, &taken), Some(target(Jpeg, None)));
		assert_eq!(smaller_target(1568, &Jpeg, &taken), None);
		assert_eq!(smaller_target(1568, &Png, &[Png]), None);
	}
}
