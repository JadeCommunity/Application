use thiserror::Error;

/// Why an image cannot go into a prompt.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Error)]
pub enum ImageRefusal {
	#[error("it is not an image")]
	NotImage,

	/// It is gone, or the person may not read it.
	#[error("it cannot be read")]
	Unreadable,

	/// This system cannot make a PNG or a JPEG of it.
	#[error("the system cannot convert it")]
	NotConverted,

	/// It stays too large however small it is made, or the system cannot make it smaller.
	#[error("it is too large")]
	TooLarge,
}
