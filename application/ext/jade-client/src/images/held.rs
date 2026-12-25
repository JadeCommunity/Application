use super::files::MessageImage;
use std::path::PathBuf;

/// The files of images that a host sent, up to a number of bytes. The one that nothing asked for in the longest time goes
/// first, and the host has it still.
#[derive(Debug)]
pub struct HeldImages {
	/// The last one that was asked for is at the end.
	images: Vec<HeldImage>,
	length: usize,
	maximum: usize,
}

#[derive(Debug)]
struct HeldImage {
	image: MessageImage,
	path: PathBuf,
	length: usize,
}

impl HeldImages {
	pub const fn new(maximum: usize) -> Self {
		return Self { images: Vec::new(), length: 0, maximum };
	}

	/// The file of `image`, which then stays the longest.
	pub fn find(&mut self, image: &MessageImage) -> Option<PathBuf> {
		let position = self.images.iter().position(|held| return held.image == *image)?;
		let held = self.images.remove(position);
		let path = held.path.clone();
		self.images.push(held);

		return Some(path);
	}

	/// Takes the file of an image, and gives the ones that have to go.
	pub fn insert(&mut self, image: MessageImage, path: PathBuf, length: usize) -> Vec<PathBuf> {
		self.images.push(HeldImage { image, path, length });
		self.length += length;

		let mut removed = Vec::new();

		// The new one stays, however large it is.
		while self.length > self.maximum && self.images.len() > 1 {
			let oldest = self.images.remove(0);
			self.length -= oldest.length;
			removed.push(oldest.path);
		}

		return removed;
	}
}

#[cfg(test)]
mod tests {
	use super::HeldImages;
	use crate::images::MessageImage;
	use std::path::PathBuf;

	fn image(name: &str) -> MessageImage {
		return MessageImage { session: "session".to_owned(), image: name.to_owned() };
	}

	#[test]
	fn the_image_that_nothing_asked_for_in_the_longest_time_goes_first() {
		let mut held = HeldImages::new(10);

		assert_eq!(held.insert(image("a"), "a".into(), 4), Vec::<PathBuf>::new());
		assert_eq!(held.insert(image("b"), "b".into(), 4), Vec::<PathBuf>::new());
		assert_eq!(held.find(&image("a")), Some("a".into()));

		assert_eq!(held.insert(image("c"), "c".into(), 4), [PathBuf::from("b")]);
		assert_eq!(held.find(&image("b")), None);
		assert_eq!(held.insert(image("d"), "d".into(), 40), [PathBuf::from("a"), PathBuf::from("c")]);
		assert_eq!(held.find(&image("d")), Some("d".into()));
	}
}
