//! What crosses to TSX and back.

use super::Plain;
use crate::session::tests::support::SNAPSHOT;
use jade_protocol::PluginSettings;
use jade_protocol::QuestionAnswer;
use jade_protocol::SettingValue;
use jade_protocol::Update;
use nsh_core::element::from_json;
use nsh_core::element::to_json;
use schemars::JsonSchema;
use serde::Serialize;
use serde::de::DeserializeOwned;
use serde_json::Value;
use serde_json::json;
use std::fmt::Debug;

/// Reads a value that a host sent, and gives what TSX gets of it.
fn cross<Type>(sent: &Value) -> Value
where
	Type: Debug + DeserializeOwned + JsonSchema + Serialize,
{
	let value: Type = serde_json::from_value(sent.clone()).expect("this version reads it");

	return to_json(&Plain(value)).expect("it crosses");
}

#[test]
fn a_session_crosses_as_the_host_sent_it() {
	let mut snapshot: Value = serde_json::from_str(SNAPSHOT).expect("the snapshot is JSON");

	// What an older host leaves out has its default.
	for (name, value) in [
		("settlesAfterTurn", json!(false)),
		("queuePaused", json!(false)),
		("wokenTooOften", json!(false)),
		("linesAdded", json!(0)),
		("linesRemoved", json!(0)),
	] {
		snapshot["details"][name] = value;
	}

	assert_eq!(cross::<Update>(&snapshot), snapshot);
}

#[test]
fn what_only_a_newer_host_has_crosses_too() {
	let plugin = json!({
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
	});

	assert_eq!(cross::<PluginSettings>(&plugin), plugin);
}

#[test]
fn a_value_of_tsx_is_one_of_the_protocol() {
	let answers = [
		json!({ "type": "choice", "options": ["yes", "no"] }),
		json!({ "type": "choice", "options": ["yes"], "text": "Later" }),
		json!({ "type": "confirmation", "confirmed": false }),
		json!({ "type": "dismissed" }),
	];

	for answer in answers {
		let Plain(taken) = from_json::<Plain<QuestionAnswer>>(&answer).expect("an answer crosses");

		assert_eq!(serde_json::to_value(taken).expect("an answer is JSON"), answer);
	}
}

#[test]
fn a_variable_of_an_agent_stays_out_of_what_is_written_about_it() {
	let value = json!({ "type": "variables", "value": { "TOKEN": "made-up-secret" } });
	let taken = from_json::<Plain<SettingValue>>(&value).expect("the value crosses");

	assert_eq!(format!("{taken:?}"), "Plain(SettingValue)");

	let wrong = json!({ "type": "variables", "value": "made-up-secret" });
	let error = from_json::<Plain<SettingValue>>(&wrong).expect_err("the value has another shape");

	assert_eq!(error.0, "expected SettingValue");
}
