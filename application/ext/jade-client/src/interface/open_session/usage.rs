use jade_protocol::Cost;
use jade_protocol::Usage;
use nsh_core::prelude::JsObject;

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
		};
	}
}

impl From<&Cost> for HostCost {
	fn from(cost: &Cost) -> Self {
		return Self { amount: cost.amount, currency: cost.currency.clone() };
	}
}
