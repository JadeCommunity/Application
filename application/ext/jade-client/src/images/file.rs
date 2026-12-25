use jade_protocol::ImageMediaType;
use std::path::PathBuf;

/// How many bytes the JSON of an image has around its data, in a prompt. It is a little more than there are.
const AROUND_DATA: usize = 64;

/// An image that a host can take, in a file.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ImageFile {
	pub path: PathBuf,
	pub media_type: ImageMediaType,

	/// How many bytes it has.
	pub length: usize,

	/// The width in pixels, as a viewer shows it.
	pub width: u32,

	/// The height in pixels, as a viewer shows it.
	pub height: u32,
}

impl ImageFile {
	/// How many bytes it takes in the JSON of a prompt, where its data is in base64.
	pub const fn length_in_prompt(&self) -> usize {
		return self.length.div_ceil(3) * 4 + AROUND_DATA;
	}

	/// The longest side in pixels.
	pub fn side(&self) -> u32 {
		return self.width.max(self.height);
	}
}
