use super::agent::AgentChanges;
use super::agent::HostAgent;
use super::plugin::HostPlugin;
use super::plugin::PluginChanges;
use super::values::HostProject;
use super::values::HostSession;
use super::values::HostState;
use super::values::ListState;
use super::values::ProjectChanges;
use super::values::SessionChanges;
use crate::Entry;
use crate::ListStatus;
use crate::Listing;
use crate::local_host::LocalHostState;
use jade_protocol::Agent;
use jade_protocol::PluginSettings;
use jade_protocol::Project;
use jade_protocol::Session;
use nsh_core::element::CallbackArgs;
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
struct ListShare<Item>
where
	Item: Entry,
{
	entries: HashMap<Item::Key, Item>,
	status: Option<ListStatus>,
}

/// The entries that are new or different, and the keys of those that are gone.
struct Difference<Item>
where
	Item: Entry,
{
	changed: Vec<Item>,
	removed: Vec<Item::Key>,
}

impl<Item> Default for ListShare<Item>
where
	Item: Entry,
{
	fn default() -> Self {
		return Self { entries: HashMap::new(), status: None };
	}
}

impl<Item> ListShare<Item>
where
	Item: Entry + Clone + PartialEq,
	Item::Key: Clone + Eq + Hash,
{
	fn update(&mut self, listing: &Listing<Item>) -> Option<Difference<Item>> {
		let present: HashSet<&Item::Key> = listing.entries.iter().map(Entry::key).collect();
		let removed: Vec<Item::Key> = self.entries.keys().filter(|key| !present.contains(key)).cloned().collect();

		let changed: Vec<Item> = listing
			.entries
			.iter()
			.filter(|entry| return self.entries.get(entry.key()) != Some(entry))
			.cloned()
			.collect();

		if changed.is_empty() && removed.is_empty() && self.status.as_ref() == Some(&listing.status) {
			return None;
		}

		for key in &removed {
			self.entries.remove(key);
		}

		self.entries
			.extend(changed.iter().map(|entry| return (entry.key().clone(), entry.clone())));
		self.status = Some(listing.status.clone());

		return Some(Difference { changed, removed });
	}
}

/// The agents that a function has.
#[derive(Debug, Default)]
pub struct AgentShare(ListShare<Agent>);

impl Share for AgentShare {
	type Source = Listing<Agent>;
	type Change = AgentChanges;

	fn update(&mut self, source: &Self::Source) -> Option<Self::Change> {
		let difference = self.0.update(source)?;
		let (status, error) = ListState::of(&source.status);

		return Some(AgentChanges {
			changed: difference.changed.iter().map(HostAgent::from).collect(),
			removed: difference.removed.iter().map(ToString::to_string).collect(),
			status,
			error,
		});
	}
}

/// The plugins that a function has, with their settings.
#[derive(Debug, Default)]
pub struct PluginShare(ListShare<PluginSettings>);

impl Share for PluginShare {
	type Source = Listing<PluginSettings>;
	type Change = PluginChanges;

	fn update(&mut self, source: &Self::Source) -> Option<Self::Change> {
		let difference = self.0.update(source)?;
		let (status, error) = ListState::of(&source.status);

		return Some(PluginChanges {
			changed: difference.changed.iter().map(HostPlugin::from).collect(),
			removed: difference.removed.iter().map(ToString::to_string).collect(),
			status,
			error,
		});
	}
}

/// The projects that a function has.
#[derive(Debug, Default)]
pub struct ProjectShare(ListShare<Project>);

impl Share for ProjectShare {
	type Source = Listing<Project>;
	type Change = ProjectChanges;

	fn update(&mut self, source: &Self::Source) -> Option<Self::Change> {
		let difference = self.0.update(source)?;
		let (status, error) = ListState::of(&source.status);

		return Some(ProjectChanges {
			changed: difference.changed.iter().map(HostProject::from).collect(),
			removed: difference.removed.iter().map(ToString::to_string).collect(),
			status,
			error,
		});
	}
}

/// The sessions that a function has.
#[derive(Debug, Default)]
pub struct SessionShare(ListShare<Session>);

impl Share for SessionShare {
	type Source = Listing<Session>;
	type Change = SessionChanges;

	fn update(&mut self, source: &Self::Source) -> Option<Self::Change> {
		let difference = self.0.update(source)?;
		let (status, error) = ListState::of(&source.status);

		return Some(SessionChanges {
			changed: difference.changed.iter().map(HostSession::from).collect(),
			removed: difference.removed.iter().map(ToString::to_string).collect(),
			status,
			error,
		});
	}
}

#[cfg(test)]
mod tests {
	use super::SessionShare;
	use super::Share;
	use super::StateShare;
	use crate::ListError;
	use crate::ListStatus;
	use crate::Listing;
	use crate::interface::HostState;
	use crate::interface::ListState;
	use crate::interface::SessionChanges;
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

	fn identifiers(changes: &SessionChanges) -> Vec<&str> {
		return changes
			.changed
			.iter()
			.map(|session| return session.identifier.as_str())
			.collect();
	}

	#[test]
	fn the_first_share_is_the_whole_list() {
		let mut share = SessionShare::default();
		let changes = share.update(&listing(3)).expect("a new follower has nothing");

		assert_eq!(identifiers(&changes), ["0", "1", "2"]);
		assert_eq!(changes.status, ListState::Ready);
		assert_eq!(share.update(&listing(3)), None);
	}

	#[test]
	fn a_change_of_one_session_carries_that_session_alone() {
		let mut share = SessionShare::default();
		let mut sessions = listing(1000);
		share.update(&sessions);

		sessions.entries[500].waiting_for_person = true;

		let changes = share.update(&sessions).expect("a session changed");

		assert_eq!(identifiers(&changes), ["500"]);
		assert!(changes.changed[0].waiting_for_person);
		assert_eq!(changes.removed, Vec::<String>::new());
	}

	#[test]
	fn a_session_that_went_is_named_once() {
		let mut share = SessionShare::default();
		let mut sessions = listing(2);
		share.update(&sessions);

		sessions.entries.remove(0);

		let changes = share.update(&sessions).expect("a session went");

		assert_eq!(changes.removed, ["0"]);
		assert_eq!(identifiers(&changes), Vec::<&str>::new());
		assert_eq!(share.update(&sessions), None);
	}

	#[test]
	fn an_empty_list_tells_when_it_is_ready_and_why_it_stopped() {
		let mut share = SessionShare::default();
		let ready = share.update(&listing(0)).expect("the list is ready");

		assert_eq!((ready.status, ready.error), (ListState::Ready, None));

		let failed = Listing { entries: Vec::new(), status: ListStatus::Failed(ListError::Request("no".to_owned())) };
		let failed = share.update(&failed).expect("the list stopped");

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
