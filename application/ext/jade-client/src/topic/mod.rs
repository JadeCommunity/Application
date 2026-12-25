//! What keeps a list or a session as the host has it (D-0041, D-0082, D-0083).
//!
//! [`follow`] subscribes to a topic and applies what comes. The rules, which a [`Keeper`](keeper::Keeper) applies to recorded
//! updates in the tests:
//!
//! - The host starts a subscription without a sequence number with a snapshot. It takes the place of what was there and
//!   sets the sequence number, whatever the number was.
//! - An update applies when its sequence number follows the last one. An older one is ignored, so a repeated update
//!   changes nothing.
//! - A number that skips one means that an update went missing. The library does not apply the update, keeps the state,
//!   and subscribes again with the last number that applied. The host sends what is missing, or a snapshot. A gap right
//!   after that means that the host cannot fill it, and the next subscription starts with a snapshot.
//! - After a reconnect to the same run of the host, the connection resumes the subscription, and the state goes on. After
//!   a restart of the host, the state stays until the new snapshot takes its place (D-0081).

pub use self::followed::Followed;
pub use self::followed::Status;
pub use self::task::follow;

mod followed;
pub mod keeper;
mod task;

#[cfg(test)]
pub mod tests;
