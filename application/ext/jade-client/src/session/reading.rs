use super::Ask;
use super::TranscriptMarks;
use super::apply::apply;
use crate::Client;
use crate::topic::Followed;
use crate::topic::Status;
use crate::topic::follow;
use jade_protocol::SessionIdentifier;
use jade_protocol::SessionSnapshot;
use jade_protocol::Topic;
use jade_protocol::Update;
use tokio::sync::watch;

/// A followed session at one moment: what a caller reads, and what a change
/// notice announces.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SessionReading {
	/// The state of the session, which is empty until the first snapshot
	/// arrives. It holds what the host's snapshot holds: the transcript, the
	/// plan, the turn, and the requests and questions that wait.
	pub state: Option<SessionSnapshot>,

	pub status: Status,

	/// When each entry of the transcript of `state` last changed.
	pub marks: TranscriptMarks,

	/// The asks that stopped waiting while the session was followed, in the
	/// order they did, with their last status: answered, with the client that
	/// answered, or cancelled. A snapshot leaves them as they are, and
	/// following the session again starts with none, because the host's
	/// snapshot holds only the asks that wait.
	pub closed: Vec<Ask>,
}

impl SessionReading {
	/// Follows a session on the connection of `client`, as [`follow`] does. That does not start its agent, which
	/// `session/open` does.
	#[must_use]
	pub fn follow(client: &Client, session: SessionIdentifier) -> watch::Receiver<Self> {
		return follow(client, Topic::Session(session));
	}

	fn replace(&mut self, snapshot: SessionSnapshot) -> bool {
		if self.state.as_ref() == Some(&snapshot) {
			return false;
		}

		let old = self.state.as_ref().map_or_default(|state| return state.transcript.as_slice());

		self.marks.replace(old, &snapshot.transcript);
		self.state = Some(snapshot);

		return true;
	}
}

impl Followed for SessionReading {
	fn empty() -> Self {
		return Self { state: None, status: Status::Loading, marks: TranscriptMarks::default(), closed: Vec::new() };
	}

	fn status_mut(&mut self) -> &mut Status {
		return &mut self.status;
	}

	fn apply(&mut self, update: Update) -> bool {
		let update = match update {
			Update::SessionSnapshot(snapshot) => return self.replace(*snapshot),
			update => update,
		};

		let Self { state, marks, closed, .. } = self;

		return state.as_mut().is_some_and(|state| return apply(state, marks, closed, update));
	}
}
