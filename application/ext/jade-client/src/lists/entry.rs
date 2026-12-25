use jade_protocol::Agent;
use jade_protocol::AgentIdentifier;
use jade_protocol::PluginIdentifier;
use jade_protocol::PluginSettings;
use jade_protocol::Project;
use jade_protocol::ProjectIdentifier;
use jade_protocol::Session;
use jade_protocol::SessionIdentifier;
use jade_protocol::Topic;
use jade_protocol::Update;

/// What an update does to a list.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Change<Item>
where
	Item: Entry,
{
	/// The entries of the update replace the whole list, as a snapshot does.
	Replace(Vec<Item>),

	/// The entry is new, or replaces the entry with the same key.
	Upsert(Item),

	/// The entry with this key left the list.
	Remove(Item::Key),

	/// The update is not about the entries, as one of a kind that this version
	/// does not know. It still counts in the sequence of the topic.
	Nothing,
}

/// An item of a list that a client keeps: the topic that carries the list, and
/// what each kind of update does to it.
pub trait Entry: Clone + PartialEq + Send + Sync + 'static {
	/// What tells two entries apart.
	type Key: PartialEq + Send;

	/// The topic whose updates keep the list current.
	const TOPIC: Topic;

	fn key(&self) -> &Self::Key;

	/// Reads what an update of the topic does to the list.
	fn change(update: Update) -> Change<Self>;
}

impl Entry for Session {
	type Key = SessionIdentifier;

	const TOPIC: Topic = Topic::Index;

	fn key(&self) -> &Self::Key {
		return &self.identifier;
	}

	fn change(update: Update) -> Change<Self> {
		return match update {
			Update::IndexSession(session) => Change::Upsert(session),
			Update::IndexSessionRemoved(removed) => Change::Remove(removed.session),
			Update::IndexSnapshot(snapshot) => Change::Replace(snapshot.sessions),
			_ => Change::Nothing,
		};
	}
}

impl Entry for Agent {
	type Key = AgentIdentifier;

	const TOPIC: Topic = Topic::Agents;

	fn key(&self) -> &Self::Key {
		return &self.identifier;
	}

	fn change(update: Update) -> Change<Self> {
		return match update {
			Update::Agent(agent) => Change::Upsert(agent),
			Update::AgentsSnapshot(snapshot) => Change::Replace(snapshot.agents),
			_ => Change::Nothing,
		};
	}
}

impl Entry for Project {
	type Key = ProjectIdentifier;

	const TOPIC: Topic = Topic::Projects;

	fn key(&self) -> &Self::Key {
		return &self.identifier;
	}

	fn change(update: Update) -> Change<Self> {
		return match update {
			Update::Project(project) => Change::Upsert(project),
			Update::ProjectRemoved(removed) => Change::Remove(removed.project),
			Update::ProjectsSnapshot(snapshot) => Change::Replace(snapshot.projects),
			_ => Change::Nothing,
		};
	}
}

impl Entry for PluginSettings {
	type Key = PluginIdentifier;

	const TOPIC: Topic = Topic::Settings;

	fn key(&self) -> &Self::Key {
		return &self.plugin;
	}

	fn change(update: Update) -> Change<Self> {
		return match update {
			// Those of the host itself have the identifier `HOST_SETTINGS`, which no plugin has.
			Update::SettingsPlugin(settings) | Update::SettingsHost(settings) => Change::Upsert(settings),
			Update::SettingsSnapshot(snapshot) => {
				Change::Replace(snapshot.plugins.into_iter().chain(snapshot.host).collect())
			}
			_ => Change::Nothing,
		};
	}
}
