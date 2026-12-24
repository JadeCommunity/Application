use crate::ListStatus;
use crate::local_host::LocalHostState;
use jade_protocol::Project;
use jade_protocol::Session;
use jade_protocol::SessionState;
use jade_protocol::VersionRange;
use nsh_core::prelude::JsObject;
use nsh_core::prelude::PropEnum;
use std::path::Path;

/// The state of the connection to the host. `logFile` is the path of what the host wrote, when there is such a file.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
#[prop(tag = "kind")]
pub enum HostState {
	Connecting,
	Connected,

	/// The host was there and went away.
	Reconnecting {
		#[prop(skip_none)]
		log_file: Option<String>,
	},

	VersionNotSupported {
		application: HostVersions,
		host: HostVersions,

		#[prop(skip_none)]
		log_file: Option<String>,
	},

	/// No host answers, and the one that the application started ended. The reason is what it said, in its own words.
	NotStarted {
		reason: String,

		#[prop(skip_none)]
		log_file: Option<String>,
	},
}

/// The versions of the protocol that one side speaks, both ends included.
#[derive(Debug, Clone, Copy, PartialEq, Eq, JsObject)]
pub struct HostVersions {
	pub minimum: u32,
	pub maximum: u32,
}

/// How far a list is from what the host holds.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, PropEnum)]
pub enum ListState {
	/// The list waits for the host. What it holds is empty or from before.
	#[default]
	Loading,

	/// The list is what the host holds.
	Ready,

	/// The list stopped following the host.
	Failed,
}

/// A folder that a person added to the host, to which sessions belong.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
pub struct HostProject {
	pub identifier: String,
	pub name: String,

	/// The absolute path of the folder, on the computer of the host.
	pub folder: String,

	/// Whether the folder is still there. No session starts in a project without its folder.
	pub folder_exists: bool,
}

/// Where a session is. `unknown` is a state of a newer host.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, PropEnum)]
pub enum HostSessionState {
	Working,

	#[default]
	Active,

	Settled,
	Unknown,
}

/// A session of the host, without its transcript.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
pub struct HostSession {
	pub identifier: String,

	/// The identifier of its agent, such as `claude-code`.
	pub agent: String,

	/// The identifier of its project. A session without one runs in a folder of its own (D-0143).
	#[prop(skip_none)]
	pub project: Option<String>,

	/// The title that the agent gave. Until then, the first line of the person's first prompt that says something, cut to
	/// fit a list. A session has none before its first prompt.
	#[prop(skip_none)]
	pub title: Option<String>,

	pub state: HostSessionState,

	/// Whether a permission request or a question waits for the person.
	pub waiting_for_person: bool,

	/// Whether it settles when its turn ends, because the person settled it while the turn runs.
	pub settles_after_turn: bool,

	/// When it last changed, in milliseconds since the start of 1970.
	pub updated_at: u64,

	pub lines_added: u64,
	pub lines_removed: u64,
}

/// What changed in the list of projects since the last call.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
pub struct ProjectChanges {
	/// The projects that are new or different.
	pub changed: Vec<HostProject>,

	/// The identifiers of the projects that are gone.
	pub removed: Vec<String>,

	pub status: ListState,

	/// Why the list stopped, when its status is `failed`.
	#[prop(skip_none)]
	pub error: Option<String>,
}

/// What changed in the list of sessions since the last call.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
pub struct SessionChanges {
	/// The sessions that are new or different.
	pub changed: Vec<HostSession>,

	/// The identifiers of the sessions that are gone.
	pub removed: Vec<String>,

	pub status: ListState,

	/// Why the list stopped, when its status is `failed`.
	#[prop(skip_none)]
	pub error: Option<String>,
}

impl From<&LocalHostState> for HostState {
	fn from(state: &LocalHostState) -> Self {
		return match state {
			LocalHostState::Connecting => Self::Connecting,
			LocalHostState::Connected => Self::Connected,
			LocalHostState::Reconnecting { log_file } => Self::Reconnecting { log_file: text(log_file.as_deref()) },
			LocalHostState::VersionNotSupported { versions, log_file } => Self::VersionNotSupported {
				application: versions.client.into(),
				host: versions.host.into(),
				log_file: text(log_file.as_deref()),
			},
			LocalHostState::NotStarted(failure) => {
				Self::NotStarted { reason: failure.reason.clone(), log_file: text(failure.log_file.as_deref()) }
			}
		};
	}
}

fn text(path: Option<&Path>) -> Option<String> {
	return path.map(|path| return path.display().to_string());
}

impl From<VersionRange> for HostVersions {
	fn from(range: VersionRange) -> Self {
		return Self { minimum: range.minimum.0, maximum: range.maximum.0 };
	}
}

impl ListState {
	/// The state of a list, and the reason when it stopped.
	pub(super) fn of(status: &ListStatus) -> (Self, Option<String>) {
		return match status {
			ListStatus::Loading => (Self::Loading, None),
			ListStatus::Ready => (Self::Ready, None),
			ListStatus::Failed(error) => (Self::Failed, Some(error.to_string())),
		};
	}
}

impl From<&Project> for HostProject {
	fn from(project: &Project) -> Self {
		return Self {
			identifier: project.identifier.to_string(),
			name: project.name.clone(),
			folder: project.folder.clone(),
			folder_exists: project.folder_exists,
		};
	}
}

impl From<&SessionState> for HostSessionState {
	fn from(state: &SessionState) -> Self {
		return match state {
			SessionState::Working => Self::Working,
			SessionState::Active => Self::Active,
			SessionState::Settled => Self::Settled,
			SessionState::Unknown(_) => Self::Unknown,
		};
	}
}

impl From<&Session> for HostSession {
	fn from(session: &Session) -> Self {
		return Self {
			identifier: session.identifier.to_string(),
			agent: session.agent.to_string(),
			project: session.project.as_ref().map(ToString::to_string),
			title: session.title.clone(),
			state: HostSessionState::from(&session.state),
			waiting_for_person: session.waiting_for_person,
			settles_after_turn: session.settles_after_turn,
			updated_at: session.updated_at.0,
			lines_added: session.lines_added,
			lines_removed: session.lines_removed,
		};
	}
}
