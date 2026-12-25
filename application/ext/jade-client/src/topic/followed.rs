use crate::SubscriptionError;
use jade_protocol::Update;

/// How far a state is from what the host holds.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Status {
	/// It waits for the host's snapshot. This holds before the first one arrives, and again after the host restarted. The
	/// state is then empty or from before.
	Loading,

	/// It is what the host holds, up to the updates still on their way.
	Ready,

	/// The library stopped following the host, as when the host refuses the topic. The state is the last one.
	Failed(SubscriptionError),
}

/// A state that the snapshot and the updates of a topic keep current.
pub trait Followed: Send + Sync + 'static {
	/// Nothing, which waits for a snapshot.
	fn empty() -> Self;

	fn status_mut(&mut self) -> &mut Status;

	/// Applies a snapshot or an update, and tells whether it changed anything.
	fn apply(&mut self, update: Update) -> bool;
}
