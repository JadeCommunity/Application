//! The images of prompts, as files of this process (T-0169).
//!
//! A window shows an image from a file, so that its bytes never go through TSX: NSH reads and decodes it away from the
//! engine, at the size that shows, and keeps only so much of it in memory. [`ImageFiles`] has the folder of these files,
//! for the images that the person adds to a prompt and for those that a conversation shows.
//!
//! An image that a host would refuse becomes one that it takes, when the system can do that: another type becomes a PNG or a
//! JPEG, and one that is too large becomes smaller.

pub use self::file::ImageFile;
pub use self::files::ImageFiles;
pub use self::files::MessageImage;
pub use self::refusal::ImageRefusal;

mod convert;
mod file;
mod files;
mod folder;
mod header;
mod held;
mod plan;
mod refusal;

#[cfg(test)]
mod tests;
