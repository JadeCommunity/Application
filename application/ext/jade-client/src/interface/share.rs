use super::plain::Plain;
use super::values::HostState;
use super::values::ListState;
use crate::Entry;
use crate::ListStatus;
use crate::Listing;
use crate::local_host::LocalHostState;
use nsh_core::element::CallbackArgs;
use schemars::JsonSchema;
use serde::Deserialize;
use serde::Serialize;
use serde::de::DeserializeOwned;
use std::collections::HashMap;
use std::collections::HashSet;
use std::fmt::Debug;
use std::hash::Hash;

/// The state of the connection that a function has.
#[derive(Debug, Default)]
pub struct StateShare(Option<LocalHostState>);

/// What a function of TSX has of a part of the host.
pub trait Share: Default + 'static {
	/// The part of the host, as the library keeps it.
	type Source: 'static;

	/// What TSX gets when the part is different from what it has.
	type Change: CallbackArgs + Debug + 'static;

	/// Takes the part as it is now, and gives what TSX does not have yet. Gives `None` when TSX has everything.
	fn update(&mut self, source: &Self::Source) -> Option<Self::Change>;
}

impl Share for StateShare {
	type Source = LocalHostState;
	type Change = HostState;

	fn update(&mut self, source: &Self::Source) -> Option<Self::Change> {
		if self.0.as_ref() == Some(source) {
			return None;
		}

		self.0 = Some(source.clone());

		return Some(HostState::from(source));
	}
}

/// Whether the disk has the drafts, as a function knows it.
#[derive(Debug, Default)]
pub struct SavedShare(Option<bool>);

impl Share for SavedShare {
	type Source = bool;
	type Change = bool;

	fn update(&mut self, source: &Self::Source) -> Option<Self::Change> {
		return (self.0.replace(*source) != Some(*source)).then_some(*source);
	}
}

/// The entries of a list that a function has, and the status that it knows.
#[derive(Debug)]
pub struct ListShare<Item>
where
	Item: Entry,
{
	entries: HashMap<Item::Key, Item>,
	status: Option<ListStatus>,
}

/// What changed in a list since the last call.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[schemars(rename = "{Item}Changes")]
pub struct ListChanges<Item> {
	/// The entries that are new or different.
	pub changed: Vec<Item>,

	/// The identifiers of the entries that are gone.
	pub removed: Vec<String>,

	pub status: ListState,

	/// Why the list stopped, when its status is `failed`.
	pub error: Option<String>,
}

impl<Item> Default for ListShare<Item>
where
	Item: Entry,
{
	fn default() -> Self {
		return Self { entries: HashMap::new(), status: None };
	}
}

impl<Item> Share for ListShare<Item>
where
	Item: Entry + Debug + DeserializeOwned + JsonSchema + Serialize,
	Item::Key: Clone + Debug + Eq + Hash + ToString,
{
	type Source = Listing<Item>;
	type Change = Plain<ListChanges<Item>>;

	fn update(&mut self, source: &Self::Source) -> Option<Self::Change> {
		let present: HashSet<&Item::Key> = source.entries.iter().map(Entry::key).collect();
		let removed: Vec<Item::Key> = self.entries.keys().filter(|key| !present.contains(key)).cloned().collect();

		let changed: Vec<Item> = source
			.entries
			.iter()
			.filter(|entry| return self.entries.get(entry.key()) != Some(entry))
			.cloned()
			.collect();

		if changed.is_empty() && removed.is_empty() && self.status.as_ref() == Some(&source.status) {
			return None;
		}

		for key in &removed {
			self.entries.remove(key);
		}

		self.entries
			.extend(changed.iter().map(|entry| return (entry.key().clone(), entry.clone())));
		self.status = Some(source.status.clone());

		let (status, error) = ListState::of(&source.status);

		return Some(Plain(ListChanges {
			changed,
			removed: removed.iter().map(ToString::to_string).collect(),
			status,
			error,
		}));
	}
}

#[cfg(test)]
mod tests {
	use super::ListChanges;
	use super::ListShare;
	use super::Plain;
	use super::Share;
	use super::StateShare;
	use crate::ListError;
	use crate::ListStatus;
	use crate::Listing;
	use crate::interface::HostState;
	use crate::interface::ListState;
	use crate::local_host::LocalHostState;
	use jade_protocol::AgentIdentifier;
	use jade_protocol::ProjectIdentifier;
	use jade_protocol::Session;
	use jade_protocol::SessionIdentifier;
	use jade_protocol::SessionState;
	use jade_protocol::Timestamp;

	fn session(identifier: usize) -> Session {
		return Session {
			identifier: SessionIdentifier::new(identifier.to_string()),
			agent: AgentIdentifier::new("pi"),
			agent_session: None,
			project: Some(ProjectIdentifier::new("host")),
			title: None,
			state: SessionState::Active,
			waiting_for_person: false,
			settles_after_turn: false,
			error: None,
			created_at: Timestamp(1),
			updated_at: Timestamp(1),
			lines_added: 0,
			lines_removed: 0,
		};
	}

	fn listing(count: usize) -> Listing<Session> {
		return Listing { entries: (0..count).map(session).collect(), status: ListStatus::Ready };
	}

	fn identifiers(changes: &ListChanges<Session>) -> Vec<String> {
		return changes
			.changed
			.iter()
			.map(|session| return session.identifier.to_string())
			.collect();
	}

	#[test]
	fn the_first_share_is_the_whole_list() {
		let mut share = ListShare::default();
		let Plain(changes) = share.update(&listing(3)).expect("a new follower has nothing");

		assert_eq!(identifiers(&changes), ["0", "1", "2"]);
		assert_eq!(changes.status, ListState::Ready);
		assert_eq!(share.update(&listing(3)), None);
	}

	#[test]
	fn a_change_of_one_session_carries_that_session_alone() {
		let mut share = ListShare::default();
		let mut sessions = listing(1000);
		share.update(&sessions);

		sessions.entries[500].waiting_for_person = true;

		let Plain(changes) = share.update(&sessions).expect("a session changed");

		assert_eq!(identifiers(&changes), ["500"]);
		assert!(changes.changed[0].waiting_for_person);
		assert_eq!(changes.removed, Vec::<String>::new());
	}

	#[test]
	fn a_session_that_went_is_named_once() {
		let mut share = ListShare::default();
		let mut sessions = listing(2);
		share.update(&sessions);

		sessions.entries.remove(0);

		let Plain(changes) = share.update(&sessions).expect("a session went");

		assert_eq!(changes.removed, ["0"]);
		assert_eq!(identifiers(&changes), Vec::<String>::new());
		assert_eq!(share.update(&sessions), None);
	}

	#[test]
	fn an_empty_list_tells_when_it_is_ready_and_why_it_stopped() {
		let mut share = ListShare::default();
		let Plain(ready) = share.update(&listing(0)).expect("the list is ready");

		assert_eq!((ready.status, ready.error), (ListState::Ready, None));

		let failed = Listing { entries: Vec::new(), status: ListStatus::Failed(ListError::Request("no".to_owned())) };
		let Plain(failed) = share.update(&failed).expect("the list stopped");

		assert_eq!(failed.status, ListState::Failed);
		assert_eq!(failed.error.as_deref(), Some("the host did not return the list: no"));
	}

	#[test]
	fn a_state_comes_once() {
		let mut share = StateShare::default();

		assert_eq!(share.update(&LocalHostState::Connecting), Some(HostState::Connecting));
		assert_eq!(share.update(&LocalHostState::Connecting), None);
		assert_eq!(share.update(&LocalHostState::Connected), Some(HostState::Connected));
	}
}
