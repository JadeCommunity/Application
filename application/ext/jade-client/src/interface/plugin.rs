use super::plain::Plain;
use super::request::RequestFailure;
use super::values::ListState;
use jade_protocol::ArgumentsSettingValue;
use jade_protocol::BooleanSettingValue;
use jade_protocol::HostStatusResult;
use jade_protocol::IntegerSettingValue;
use jade_protocol::NumberSettingValue;
use jade_protocol::PluginSettings;
use jade_protocol::Setting;
use jade_protocol::SettingChoice;
use jade_protocol::SettingControl;
use jade_protocol::SettingSource;
use jade_protocol::SettingValue;
use jade_protocol::TextSettingValue;
use jade_protocol::VariablesSettingValue;
use nsh_core::prelude::JsObject;
use nsh_core::prelude::PropEnum;
use std::fmt;

/// A plugin that the host loaded, with its settings (D-0085, D-0102).
#[derive(Debug, Clone, PartialEq, JsObject)]
pub struct HostPlugin {
	pub identifier: String,
	pub version: String,

	/// Whether it comes with Jade.
	pub built_in: bool,

	/// The settings that it declares, in its order, and then the ones that every plugin with one agent has: `program`,
	/// `arguments` and `environment`. No plugin declares one with these keys.
	pub settings: Vec<HostSetting>,
}

/// A setting of a plugin, with its value.
#[derive(Debug, Clone, PartialEq, JsObject)]
pub struct HostSetting {
	/// What names it to the host, in `changeSetting` and in the configuration file.
	pub key: String,

	pub title: String,

	#[prop(skip_none)]
	pub description: Option<String>,

	pub source: HostSettingSource,
	pub control: HostSettingControl,

	/// Why the value that was set is not valid, in the words of the host. The setting then has its default.
	#[prop(skip_none)]
	pub problem: Option<String>,
}

/// Where the value of a setting comes from. `unknown` is a source of a newer host.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, PropEnum)]
pub enum HostSettingSource {
	/// Nothing sets it, so it has its default.
	Default,

	/// A client set it, and the host keeps it for the profile.
	Profile,

	/// The configuration file of the host sets it, and no client can change it.
	File,

	#[default]
	Unknown,
}

/// How the person changes a setting, with its value and its default.
#[derive(Debug, Clone, PartialEq, JsObject)]
#[prop(tag = "kind")]
pub enum HostSettingControl {
	Text {
		value: String,
		default: String,

		/// The values that it allows. Empty when it takes any text.
		choices: Vec<HostSettingChoice>,
	},

	Number {
		value: f64,
		default: f64,

		#[prop(skip_none)]
		minimum: Option<f64>,

		#[prop(skip_none)]
		maximum: Option<f64>,
	},

	Integer {
		value: i64,
		default: i64,

		#[prop(skip_none)]
		minimum: Option<i64>,

		#[prop(skip_none)]
		maximum: Option<i64>,
	},

	Boolean {
		value: bool,
		default: bool,
	},

	/// The arguments of an agent. The default is none.
	Arguments {
		value: Vec<String>,
	},

	/// The variables of an agent, ordered by name. The default is none.
	Variables {
		value: Vec<HostVariable>,
	},

	/// A kind of a newer host, which this version cannot change.
	Unknown,
}

/// One of the values that a text setting allows.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
pub struct HostSettingChoice {
	pub value: String,
	pub label: String,
}

/// A variable of an agent. Its value can be a secret.
#[derive(Clone, PartialEq, Eq, JsObject)]
pub struct HostVariable {
	pub name: String,
	pub value: String,
}

/// A new value for a setting. Its kind is that of the control.
#[derive(Debug, Clone, PartialEq, JsObject)]
#[prop(tag = "kind")]
pub enum HostSettingValue {
	Text { value: String },
	Number { value: f64 },
	Integer { value: i64 },
	Boolean { value: bool },
	Arguments { value: Vec<String> },
	Variables { value: Vec<HostVariable> },
}

/// What changed in the list of plugins since the last call.
#[derive(Debug, Clone, PartialEq, JsObject)]
pub struct PluginChanges {
	/// The plugins that are new or different.
	pub changed: Vec<HostPlugin>,

	/// The identifiers of the plugins that are gone.
	pub removed: Vec<String>,

	pub status: ListState,

	/// Why the list stopped, when its status is `failed`.
	#[prop(skip_none)]
	pub error: Option<String>,
}

/// A plugin that the host did not load.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
pub struct HostFailedPlugin {
	/// Its identifier, or where it is when the host could not read that.
	pub plugin: String,

	/// Why, in the words of the host.
	pub reason: String,
}

/// What came of asking for the plugins that did not load.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
#[prop(tag = "kind")]
pub enum FailedPluginsOutcome {
	Done { plugins: Vec<HostFailedPlugin> },
	Failed { failure: Plain<RequestFailure> },
}

// Whatever writes one to a log, such as an error of NSH, leaves the value out.
impl fmt::Debug for HostVariable {
	fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
		return formatter
			.debug_struct("HostVariable")
			.field("name", &self.name)
			.finish_non_exhaustive();
	}
}

impl From<&PluginSettings> for HostPlugin {
	fn from(plugin: &PluginSettings) -> Self {
		return Self {
			identifier: plugin.plugin.to_string(),
			version: plugin.version.clone(),
			built_in: plugin.built_in,
			settings: plugin.settings.iter().map(HostSetting::from).collect(),
		};
	}
}

impl From<&Setting> for HostSetting {
	fn from(setting: &Setting) -> Self {
		return Self {
			key: setting.key.clone(),
			title: setting.title.clone(),
			description: setting.description.clone(),
			source: HostSettingSource::from(&setting.source),
			control: HostSettingControl::from(&setting.control),
			problem: setting.problem.clone(),
		};
	}
}

impl From<&SettingSource> for HostSettingSource {
	fn from(source: &SettingSource) -> Self {
		return match source {
			SettingSource::Default => Self::Default,
			SettingSource::Profile => Self::Profile,
			SettingSource::File => Self::File,
			SettingSource::Unknown(_) => Self::Unknown,
		};
	}
}

impl From<&SettingControl> for HostSettingControl {
	fn from(control: &SettingControl) -> Self {
		return match control {
			SettingControl::Text(text) => Self::Text {
				value: text.value.clone(),
				default: text.default.clone(),
				choices: text.choices.iter().map(HostSettingChoice::from).collect(),
			},
			SettingControl::Number(number) => Self::Number {
				value: number.value,
				default: number.default,
				minimum: number.minimum,
				maximum: number.maximum,
			},
			SettingControl::Integer(integer) => Self::Integer {
				value: integer.value,
				default: integer.default,
				minimum: integer.minimum,
				maximum: integer.maximum,
			},
			SettingControl::Boolean(boolean) => Self::Boolean { value: boolean.value, default: boolean.default },
			SettingControl::Arguments(arguments) => Self::Arguments { value: arguments.value.clone() },
			SettingControl::Variables(variables) => Self::Variables {
				value: variables
					.value
					.iter()
					.map(|(name, value)| return HostVariable { name: name.clone(), value: value.clone() })
					.collect(),
			},
			SettingControl::Unknown(_) => Self::Unknown,
		};
	}
}

impl From<&SettingChoice> for HostSettingChoice {
	fn from(choice: &SettingChoice) -> Self {
		return Self { value: choice.value.clone(), label: choice.label.clone() };
	}
}

impl From<HostSettingValue> for SettingValue {
	fn from(value: HostSettingValue) -> Self {
		return match value {
			HostSettingValue::Text { value } => Self::Text(TextSettingValue { value }),
			HostSettingValue::Number { value } => Self::Number(NumberSettingValue { value }),
			HostSettingValue::Integer { value } => Self::Integer(IntegerSettingValue { value }),
			HostSettingValue::Boolean { value } => Self::Boolean(BooleanSettingValue { value }),
			HostSettingValue::Arguments { value } => Self::Arguments(ArgumentsSettingValue { value }),
			HostSettingValue::Variables { value } => Self::Variables(VariablesSettingValue {
				value: value
					.into_iter()
					.map(|variable| return (variable.name, variable.value))
					.collect(),
			}),
		};
	}
}

impl From<Result<HostStatusResult, RequestFailure>> for FailedPluginsOutcome {
	fn from(result: Result<HostStatusResult, RequestFailure>) -> Self {
		return match result {
			Ok(status) => Self::Done {
				plugins: status
					.failed_plugins
					.into_iter()
					.map(|failed| return HostFailedPlugin { plugin: failed.plugin, reason: failed.reason })
					.collect(),
			},
			Err(failure) => Self::Failed { failure: Plain(failure) },
		};
	}
}

#[cfg(test)]
mod tests {
	use super::HostPlugin;
	use super::HostSettingControl;
	use super::HostSettingSource;
	use super::HostSettingValue;
	use super::HostVariable;
	use jade_protocol::PluginSettings;
	use jade_protocol::SettingValue;
	use serde_json::json;

	fn variable(name: &str, value: &str) -> HostVariable {
		return HostVariable { name: name.to_owned(), value: value.to_owned() };
	}

	#[test]
	fn a_setting_of_a_newer_host_keeps_its_texts_and_has_no_value() {
		let plugin: PluginSettings = serde_json::from_value(json!({
			"plugin": "pi",
			"version": "0.1.0",
			"builtIn": true,
			"settings": [{
				"key": "color",
				"title": "Color",
				"source": "team",
				"control": { "type": "color", "value": "#ffffff" },
				"problem": "not a color",
			}],
		}))
		.expect("the settings of a newer host are read");

		let plugin = HostPlugin::from(&plugin);
		let setting = &plugin.settings[0];

		assert_eq!((setting.key.as_str(), setting.title.as_str()), ("color", "Color"));
		assert_eq!(setting.source, HostSettingSource::Unknown);
		assert_eq!(setting.control, HostSettingControl::Unknown);
		assert_eq!(setting.problem.as_deref(), Some("not a color"));
	}

	#[test]
	fn each_kind_of_value_crosses_as_the_protocol_has_it() {
		let values = [
			(HostSettingValue::Text { value: "claude".to_owned() }, json!({ "type": "text", "value": "claude" })),
			(HostSettingValue::Number { value: 0.5 }, json!({ "type": "number", "value": 0.5 })),
			(HostSettingValue::Integer { value: 20 }, json!({ "type": "integer", "value": 20 })),
			(HostSettingValue::Boolean { value: true }, json!({ "type": "boolean", "value": true })),
			(
				HostSettingValue::Arguments { value: vec!["--verbose".to_owned()] },
				json!({ "type": "arguments", "value": ["--verbose"] }),
			),
			(
				HostSettingValue::Variables { value: vec![variable("REGION", "south")] },
				json!({ "type": "variables", "value": { "REGION": "south" } }),
			),
		];

		for (value, expected) in values {
			let sent = SettingValue::from(value);

			assert_eq!(serde_json::to_value(sent).expect("a value is JSON"), expected);
		}
	}

	#[test]
	fn the_value_of_a_variable_stays_out_of_what_is_written_about_it() {
		let value = HostSettingValue::Variables { value: vec![variable("TOKEN", "made-up-secret")] };
		let written = format!("{value:?}");

		assert!(written.contains("TOKEN"));
		assert!(!written.contains("made-up-secret"));
	}
}
