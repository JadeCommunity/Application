use crate::interface::plain::Plain;
use jade_protocol::ConfigurationOption;
use jade_protocol::ConfigurationOptionCategory;
use jade_protocol::ConfigurationOptionChoice;
use jade_protocol::ConfigurationOptionControl;
use nsh_core::prelude::JsObject;
use nsh_core::prelude::PropEnum;

/// What the person can change in a session with `chooseOption`, such as its model.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
pub struct HostOption {
	pub identifier: String,
	pub category: HostOptionCategory,
	pub name: String,

	#[prop(skip_none)]
	pub description: Option<String>,

	/// The `value` of the choice that holds now.
	pub value: String,

	pub choices: Vec<Plain<ConfigurationOptionChoice>>,
}

/// What an option is about.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, PropEnum)]
pub enum HostOptionCategory {
	Model,

	/// How much the model reasons.
	Effort,

	/// What the agent may do without asking, such as only plan. Not every agent has one.
	Mode,

	#[default]
	Other,
}

impl HostOption {
	/// The option as TSX gets it, or `None` for one that is not a choice. No agent has such an option today.
	pub(super) fn of(option: &ConfigurationOption) -> Option<Self> {
		let ConfigurationOptionControl::Select(select) = &option.control else {
			return None;
		};

		return Some(Self {
			identifier: option.identifier.to_string(),
			category: HostOptionCategory::from(&option.category),
			name: option.name.clone(),
			description: option.description.clone(),
			value: select.current_value.clone(),
			choices: select.choices.iter().cloned().map(Plain).collect(),
		});
	}
}

impl From<&ConfigurationOptionCategory> for HostOptionCategory {
	fn from(category: &ConfigurationOptionCategory) -> Self {
		return match category {
			ConfigurationOptionCategory::Model => Self::Model,
			ConfigurationOptionCategory::ThinkingLevel => Self::Effort,
			ConfigurationOptionCategory::Mode => Self::Mode,
			ConfigurationOptionCategory::Other | ConfigurationOptionCategory::Unknown(_) => Self::Other,
		};
	}
}
