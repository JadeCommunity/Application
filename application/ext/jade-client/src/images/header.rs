use exif::In;
use exif::Tag;
use imagesize::ImageType;
use jade_protocol::ImageMediaType;
use std::io::Cursor;

/// What the beginning of an image says about it, by the rules of the host. The pixels are not decoded.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Header {
	pub format: Format,

	/// The width in pixels, as a viewer shows the image.
	pub width: u32,

	/// The height in pixels, as a viewer shows the image.
	pub height: u32,
}

/// The format of an image.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Format {
	/// One that the protocol knows.
	Known(ImageMediaType),

	/// A photo of a phone, a HEIC or an AVIF, whose pixels lost some detail already.
	Photo,

	/// A TIFF or a BMP, which has every pixel as it was.
	Exact,
}

impl Header {
	/// Nothing for bytes that are no image of a format that some system converts, and for one without pixels.
	pub fn read(bytes: &[u8]) -> Option<Self> {
		let format = match imagesize::image_type(bytes).ok()? {
			ImageType::Png => Format::Known(ImageMediaType::Png),
			ImageType::Jpeg => Format::Known(ImageMediaType::Jpeg),
			ImageType::Gif => Format::Known(ImageMediaType::Gif),
			ImageType::Webp => Format::Known(ImageMediaType::Webp),
			ImageType::Heif(_) => Format::Photo,
			ImageType::Tiff | ImageType::Bmp => Format::Exact,
			_ => return None,
		};

		let size = imagesize::blob_size(bytes).ok()?;
		let width = u32::try_from(size.width).ok().filter(|width| return *width > 0)?;
		let height = u32::try_from(size.height).ok().filter(|height| return *height > 0)?;

		if is_on_its_side(bytes) {
			return Some(Self { format, width: height, height: width });
		}

		return Some(Self { format, width, height });
	}
}

/// Whether the metadata of an image has its viewers turn it by a quarter, as a phone writes for a photo that it took
/// upright.
fn is_on_its_side(bytes: &[u8]) -> bool {
	return exif::Reader::new()
		.read_from_container(&mut Cursor::new(bytes))
		.ok()
		.and_then(|metadata| return metadata.get_field(Tag::Orientation, In::PRIMARY)?.value.get_uint(0))
		.is_some_and(|orientation| return (5..=8).contains(&orientation));
}
