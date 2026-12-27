//! What a person wrote and did not send, on the disk of this device (D-0154).
//!
//! Each draft has a folder with one JSON file and its images, so that a change of one never writes another. The file is
//! replaced as a whole, after its images are there: a crash, a kill or a full disk leaves the last good state.
//!
//! A folder of drafts belongs to one process while that runs, which holds a lock on it. Another copy of the application for
//! the same host makes a folder of its own, so neither can write over the drafts of the other or send one twice. The
//! next process to start takes the folders of those that ended, and puts their drafts together ([`DraftFolder`]).
//!
//! [`DraftKeeper`] writes away from the engine, a moment after a change.

pub use self::draft::AnswerDraft;
pub use self::draft::CommentDraft;
pub use self::draft::Draft;
pub use self::draft::DraftImage;
pub use self::draft::EditDraft;
pub use self::draft::MentionDraft;
pub use self::draft::NewSessionDraft;
pub use self::keeper::DraftKeeper;

pub use self::folder::share_file;

use self::folder::DraftFolder;

mod draft;
mod folder;
mod keeper;

#[cfg(test)]
mod tests;
