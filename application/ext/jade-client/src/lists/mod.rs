//! The lists of sessions, agents, projects and plugin settings of a profile (D-0082).
//!
//! A [`Listing`] has the entries that the host holds, and the [topic](crate::topic) of each list keeps it current.

pub use self::entry::Change;
pub use self::entry::Entry;
pub use self::listing::Listing;

mod entry;
mod listing;

#[cfg(test)]
mod tests;
