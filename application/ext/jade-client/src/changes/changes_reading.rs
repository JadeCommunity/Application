use crate::topic::Followed;
use crate::topic::Status;
use jade_protocol::ChangesSnapshot;
use jade_protocol::Update;

/// What a plugin says about the changes of a session, at one moment.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ChangesReading {
	pub snapshot: ChangesSnapshot,
	pub status: Status,
}

impl Followed for ChangesReading {
	fn empty() -> Self {
		return Self { snapshot: ChangesSnapshot::default(), status: Status::Loading };
	}

	fn status_mut(&mut self) -> &mut Status {
		return &mut self.status;
	}

	fn apply(&mut self, update: Update) -> bool {
		let Update::ChangesSnapshot(snapshot) = update else {
			return false;
		};

		if self.snapshot == snapshot {
			return false;
		}

		self.snapshot = snapshot;

		return true;
	}
}
