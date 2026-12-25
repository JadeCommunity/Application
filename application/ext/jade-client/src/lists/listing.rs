use super::Change;
use super::Entry;
use crate::Client;
use crate::topic::Followed;
use crate::topic::Status;
use crate::topic::follow;
use jade_protocol::Update;
use tokio::sync::watch;

/// A list at one moment: what a caller reads, and what a change notice
/// announces.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Listing<Item> {
	/// The entries in the order the host listed them. A new entry goes last.
	pub entries: Vec<Item>,

	pub status: Status,
}

impl<Item> Listing<Item>
where
	Item: Entry,
{
	/// Follows the list on the connection of `client`, as [`follow`] does.
	#[must_use]
	pub fn follow(client: &Client) -> watch::Receiver<Self> {
		return follow(client, Item::TOPIC);
	}

	fn upsert(&mut self, entry: Item) -> bool {
		let Some(held) = self.entries.iter_mut().find(|held| return held.key() == entry.key()) else {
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

impl<Item> Followed for Listing<Item>
where
	Item: Entry,
{
	fn empty() -> Self {
		return Self { entries: Vec::new(), status: Status::Loading };
	}

	fn status_mut(&mut self) -> &mut Status {
		return &mut self.status;
	}

	fn apply(&mut self, update: Update) -> bool {
		return match Item::change(update) {
			Change::Replace(entries) => {
				let changed = self.entries != entries;
				self.entries = entries;

				changed
			}
			Change::Upsert(entry) => self.upsert(entry),
			Change::Remove(key) => {
				let before = self.entries.len();
				self.entries.retain(|held| return *held.key() != key);

				self.entries.len() != before
			}
			Change::Nothing => false,
		};
	}
}
