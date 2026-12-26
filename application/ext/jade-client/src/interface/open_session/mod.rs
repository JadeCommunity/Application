//! The session that the person has open, with its transcript.

pub use self::share::OpenSessionChanges;
pub use self::share::OpenSessionShare;

mod share;
mod transcript;

#[cfg(test)]
mod tests;
