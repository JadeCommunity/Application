use crate::topic::Followed;
use crate::topic::Status;
use jade_protocol::Cost;
use jade_protocol::StartedEntry;
use jade_protocol::Update;

/// The sessions that one started itself and that are not settled, at one moment.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct StartedReading {
	pub entries: Vec<StartedEntry>,

	/// What all sessions under it cost, at every level, one for each currency.
	pub total: Vec<Cost>,

	pub status: Status,
}

impl Followed for StartedReading {
	fn empty() -> Self {
		return Self { entries: Vec::new(), total: Vec::new(), status: Status::Loading };
	}

	fn status_mut(&mut self) -> &mut Status {
		return &mut self.status;
	}

	fn apply(&mut self, update: Update) -> bool {
		return match update {
			Update::StartedSnapshot(snapshot) => {
				let changed = (&self.entries, &self.total) != (&snapshot.sessions, &snapshot.total);

				self.entries = snapshot.sessions;
				self.total = snapshot.total;

				changed
			}
			Update::StartedSession(entry) => self.upsert(entry),
			Update::StartedSessionRemoved(removed) => {
				let count = self.entries.len();

				self.entries.retain(|entry| return entry.session != removed.session);

				self.entries.len() < count
			}
			Update::StartedTotal(total) => {
				let changed = self.total != total.total;

				self.total = total.total;

				changed
			}
			_ => false,
		};
	}
}

impl StartedReading {
	/// Puts an entry in the place of the one of the same session, or after the others.
	fn upsert(&mut self, entry: StartedEntry) -> bool {
		let Some(held) = self.entries.iter_mut().find(|held| return held.session == entry.session) else {
			self.entries.push(entry);

			return true;
		};

		if *held == entry {
			return false;
		}

		*held = entry;

		return true;
	}
}
