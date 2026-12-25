use jade_protocol::ContextPart;
use jade_protocol::ContextPartKind;
use jade_protocol::Cost;
use jade_protocol::Usage;
use nsh_core::prelude::JsObject;
use nsh_core::prelude::PropEnum;

/// What a session used, as its agent says it. What the agent did not say is not there.
#[derive(Debug, Clone, PartialEq, JsObject)]
pub struct HostUsage {
	/// The tokens in the context of the session.
	#[prop(skip_none)]
	pub used_tokens: Option<u64>,

	/// The most tokens that the context of the model takes.
	#[prop(skip_none)]
	pub context_window: Option<u64>,

	/// What the session cost so far.
	#[prop(skip_none)]
	pub cost: Option<HostCost>,

	/// What the tokens in the context are, in the order of the agent. Their tokens add up to `usedTokens`, and each kind
	/// besides `other` comes at most once.
	#[prop(skip_none)]
	pub parts: Option<Vec<HostContextPart>>,
}

/// A part of what the context of a session holds.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
pub struct HostContextPart {
	pub kind: HostContextPartKind,

	/// The name of the part in the words of the agent, which one of the kind `other` has.
	#[prop(skip_none)]
	pub name: Option<String>,

	pub tokens: u64,

	/// Whether the tokens are an estimate, because the agent does not count this part.
	pub estimated: bool,
}

/// What a part of a context holds. A kind of a newer host is `other`.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, PropEnum)]
pub enum HostContextPartKind {
	/// The prompt of the system, without what has a kind of its own.
	SystemPrompt,

	/// The tools that the agent has without an MCP server.
	SystemTools,

	/// The tools of MCP servers.
	McpTools,

	/// The files with instructions for the agent, those of the person for every project included.
	ProjectInstructions,

	/// The list of skills that the agent can load.
	Skills,

	/// What the person and the agent wrote, with the thoughts of the agent.
	Messages,

	/// The tool calls and what the tools gave.
	ToolUses,

	#[default]
	Other,
}

/// An amount of money.
#[derive(Debug, Clone, PartialEq, JsObject)]
pub struct HostCost {
	pub amount: f64,

	/// The code of the currency in the words of the agent, such as `USD`.
	pub currency: String,
}

impl From<&Usage> for HostUsage {
	fn from(usage: &Usage) -> Self {
		return Self {
			used_tokens: usage.used_tokens,
			context_window: usage.context_window,
			cost: usage.cost.as_ref().map(HostCost::from),
			parts: (!usage.parts.is_empty()).then(|| return usage.parts.iter().map(HostContextPart::from).collect()),
		};
	}
}

impl From<&ContextPart> for HostContextPart {
	fn from(part: &ContextPart) -> Self {
		return Self {
			kind: HostContextPartKind::from(&part.kind),
			name: part.name.clone(),
			tokens: part.tokens,
			estimated: part.estimated,
		};
	}
}

impl From<&ContextPartKind> for HostContextPartKind {
	fn from(kind: &ContextPartKind) -> Self {
		return match kind {
			ContextPartKind::SystemPrompt => Self::SystemPrompt,
			ContextPartKind::SystemTools => Self::SystemTools,
			ContextPartKind::McpTools => Self::McpTools,
			ContextPartKind::ProjectInstructions => Self::ProjectInstructions,
			ContextPartKind::Skills => Self::Skills,
			ContextPartKind::Messages => Self::Messages,
			ContextPartKind::ToolUses => Self::ToolUses,
			ContextPartKind::Other | ContextPartKind::Unknown(_) => Self::Other,
		};
	}
}

impl From<&Cost> for HostCost {
	fn from(cost: &Cost) -> Self {
		return Self { amount: cost.amount, currency: cost.currency.clone() };
	}
}
