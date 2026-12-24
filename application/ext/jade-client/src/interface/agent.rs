use super::values::ListState;
use jade_protocol::Agent;
use jade_protocol::AgentModel;
use jade_protocol::AgentState;
use jade_protocol::ConfigurationOptionChoice;
use jade_protocol::ImageSupport;
use nsh_core::prelude::JsObject;
use nsh_core::prelude::PropEnum;

/// An agent of the host, with the models that a new session can start on (D-0101).
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
pub struct HostAgent {
	pub identifier: String,
	pub name: String,

	/// The identifier of the plugin that declares it.
	pub plugin: String,

	pub state: HostAgentState,

	/// The version of its program, when its plugin read it.
	#[prop(skip_none)]
	pub version: Option<String>,

	/// What the person can do when it is not ready, in the words of its plugin.
	#[prop(skip_none)]
	pub hint: Option<String>,

	/// Its models, in its order. The host asks a ready agent for them when it starts, so they can come a moment later.
	pub models: Vec<HostModel>,

	/// The permission modes that a new session can start in, in its order. They come with the models, and an agent without
	/// modes has none.
	pub modes: Vec<HostChoice>,

	/// The `value` of the mode that a session gets when the person picks none, when the agent says which. The settings of
	/// a project can name another.
	#[prop(skip_none)]
	pub default_mode: Option<String>,
}

/// Whether an agent can start. `unknown` is a state of a newer host.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, PropEnum)]
pub enum HostAgentState {
	Ready,

	/// Its program is not on the computer of the host.
	Missing,

	/// The person has to sign in to it, with the agent itself.
	SignInRequired,

	/// Its plugin does not support the installed version.
	VersionUnsupported,

	#[default]
	Unknown,
}

/// A model that an agent offers.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
pub struct HostModel {
	/// What names the model to the host, in `createSession` and in the option of a session.
	pub value: String,

	pub name: String,

	#[prop(skip_none)]
	pub description: Option<String>,

	/// How much it can reason, in the order of the agent. Empty when the agent offers no choice.
	pub efforts: Vec<HostChoice>,

	/// The `value` of the effort that a session gets when the person picks none, when the agent says which.
	#[prop(skip_none)]
	pub default_effort: Option<String>,

	/// The media types of the images that a prompt can carry on this model, such as `image/png`. Absent when the model
	/// takes no images, or when the agent does not say.
	#[prop(skip_none)]
	pub images: Option<Vec<String>>,
}

/// One of the values that the person can pick.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
pub struct HostChoice {
	/// What names it to the host.
	pub value: String,

	pub name: String,

	#[prop(skip_none)]
	pub description: Option<String>,

	/// `true` for a mode in which the agent does everything without asking the person. No other choice has it.
	#[prop(skip_none)]
	pub unrestricted: Option<bool>,

	/// The images that a prompt can carry while a model holds, as in `HostModel`. Only a model has them.
	#[prop(skip_none)]
	pub images: Option<Vec<String>>,
}

/// What changed in the list of agents since the last call.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
pub struct AgentChanges {
	/// The agents that are new or different.
	pub changed: Vec<HostAgent>,

	/// The identifiers of the agents that are gone.
	pub removed: Vec<String>,

	pub status: ListState,

	/// Why the list stopped, when its status is `failed`.
	#[prop(skip_none)]
	pub error: Option<String>,
}

impl From<&Agent> for HostAgent {
	fn from(agent: &Agent) -> Self {
		return Self {
			identifier: agent.identifier.to_string(),
			name: agent.name.clone(),
			plugin: agent.plugin.to_string(),
			state: HostAgentState::from(&agent.state),
			version: agent.version.clone(),
			hint: agent.hint.clone(),
			models: agent.models.iter().map(HostModel::from).collect(),
			modes: agent.modes.iter().map(HostChoice::from).collect(),
			default_mode: agent.default_mode.clone(),
		};
	}
}

impl From<&AgentState> for HostAgentState {
	fn from(state: &AgentState) -> Self {
		return match state {
			AgentState::Installed => Self::Ready,
			AgentState::Missing => Self::Missing,
			AgentState::SignInRequired => Self::SignInRequired,
			AgentState::VersionUnsupported => Self::VersionUnsupported,
			AgentState::Unknown(_) => Self::Unknown,
		};
	}
}

impl From<&AgentModel> for HostModel {
	fn from(model: &AgentModel) -> Self {
		return Self {
			value: model.value.clone(),
			name: model.name.clone(),
			description: model.description.clone(),
			efforts: model.efforts.iter().map(HostChoice::from).collect(),
			default_effort: model.default_effort.clone(),
			images: model.images.as_ref().map(media_types),
		};
	}
}

impl From<&ConfigurationOptionChoice> for HostChoice {
	fn from(choice: &ConfigurationOptionChoice) -> Self {
		return Self {
			value: choice.value.clone(),
			name: choice.name.clone(),
			description: choice.description.clone(),
			unrestricted: choice.unrestricted.then_some(true),
			images: choice.images.as_ref().map(media_types),
		};
	}
}

fn media_types(support: &ImageSupport) -> Vec<String> {
	return support.media_types.iter().map(ToString::to_string).collect();
}
