//! The state of a session, built from what the host sends (D-0040, D-0041).
//!
//! A [`SessionReading`] has the state, and the [topic](crate::topic) of the session keeps it current:
//!
//! - A field that an update leaves out stays as it was. A message or a tool
//!   call is added by its identifier and changed by the next update with that
//!   identifier. A chunk appends to its message. A plan, the configuration
//!   options, the slash commands and the usage are replaced whole.
//! - The state keeps the permission requests and the questions that wait for an
//!   answer. One that was answered or cancelled leaves it for the reading's
//!   `closed`, with the client that answered (D-0097), so that a client can
//!   say that another one answered (D-0028).

pub use self::ask::Ask;
pub use self::marks::EntryChange;
pub use self::marks::TranscriptMarks;
pub use self::reading::SessionReading;

mod apply;
mod ask;
mod marks;
mod reading;

#[cfg(test)]
pub mod tests;
