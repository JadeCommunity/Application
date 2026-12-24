use jade_protocol::AgentIdentifier;
use jade_protocol::ModelChoice;
use jade_protocol::ProjectIdentifier;
use jade_protocol::SessionCreateParameters;
use nsh_core::prelude::JsObject;

/// What a new session runs with, and where.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
pub struct HostNewSession {
	/// The identifier of its project. Without one the session runs in a folder of its own (D-0143).
	pub project: Option<String>,

	/// The identifier of its agent.
	pub agent: String,

	/// Without one, the agent starts on its own default.
	pub model: Option<HostModelChoice>,

	/// The `value` of one of the modes of the agent, which holds from the first turn on. Without one, the agent starts in
	/// the mode that its own settings name, and those of a project can name another.
	pub mode: Option<String>,
}

/// A model of an agent, with one of the efforts of that model.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
pub struct HostModelChoice {
	/// The `value` of the model.
	pub model: String,

	/// The `value` of the effort. Without one, the agent starts on the default of the model.
	pub effort: Option<String>,
}

impl From<HostNewSession> for SessionCreateParameters {
	fn from(session: HostNewSession) -> Self {
		return Self {
			project: session.project.map(ProjectIdentifier::new),
			agent: AgentIdentifier::new(session.agent),
			model: session
				.model
				.map(|choice| return ModelChoice { model: choice.model, effort: choice.effort }),
			mode: session.mode,
		};
	}
}
