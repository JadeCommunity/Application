//! Tests of what the updates of each topic do to its list, on recorded updates. The [tests of the topic](crate::topic)
//! have the rules that every list shares.

use crate::Entry;
use crate::Listing;
use crate::Status;
use crate::topic::Followed;
use jade_protocol::Agent;
use jade_protocol::AgentState;
use jade_protocol::HOST_SETTINGS;
use jade_protocol::PluginSettings;
use jade_protocol::Project;
use jade_protocol::Session;
use jade_protocol::SessionState;
use jade_protocol::SettingControl;
use serde_json::Value;
use serde_json::json;
use std::error::Error;

type TestResult = Result<(), Box<dyn Error>>;

const INDEX_SNAPSHOT: &str = include_str!("fixtures/index-snapshot.json");
const SESSION_WORKING: &str = include_str!("fixtures/index-session-working.json");
const SESSION_NEW: &str = include_str!("fixtures/index-session-new.json");
const SESSION_REMOVED: &str = include_str!("fixtures/index-session-removed.json");
const AGENTS_SNAPSHOT: &str = include_str!("fixtures/agents-snapshot.json");
const AGENT_INSTALLED: &str = include_str!("fixtures/agents-agent-installed.json");
const PROJECTS_SNAPSHOT: &str = include_str!("fixtures/projects-snapshot.json");
const PROJECT_ADDED: &str = include_str!("fixtures/projects-project-added.json");
const PROJECT_REMOVED: &str = include_str!("fixtures/projects-project-removed.json");
const SETTINGS_SNAPSHOT: &str = include_str!("fixtures/settings-snapshot.json");
const SETTINGS_CHANGED: &str = include_str!("fixtures/settings-plugin-changed.json");

/// Applies a recorded update, and tells whether it changed the list.
fn apply<Item>(listing: &mut Listing<Item>, recorded: &str) -> Result<bool, serde_json::Error>
where
	Item: Entry,
{
	return Ok(listing.apply(serde_json::from_str(recorded)?));
}

/// A list that took a recorded snapshot.
fn listing<Item>(snapshot: &str) -> Result<Listing<Item>, serde_json::Error>
where
	Item: Entry,
{
	let mut listing = Listing::empty();
	apply(&mut listing, snapshot)?;

	return Ok(listing);
}

fn identifiers(sessions: &Listing<Session>) -> Vec<&str> {
	return sessions
		.entries
		.iter()
		.map(|session| return session.identifier.as_str())
		.collect();
}

#[test]
fn a_list_starts_loading_and_empty() {
	let sessions = Listing::<Session>::empty();

	assert_eq!(sessions.entries, []);
	assert_eq!(sessions.status, Status::Loading);
}

#[test]
fn a_new_session_goes_last_and_a_changed_one_stays_in_its_place() -> TestResult {
	let mut sessions = listing::<Session>(INDEX_SNAPSHOT)?;
	assert_eq!(sessions.entries[0].state, SessionState::Active);

	assert!(apply(&mut sessions, SESSION_NEW)?);
	assert!(apply(&mut sessions, SESSION_WORKING)?);

	assert_eq!(identifiers(&sessions), ["session-1", "session-2"]);
	assert_eq!(sessions.entries[0].state, SessionState::Working);

	return Ok(());
}

#[test]
fn an_update_that_says_what_the_list_holds_changes_nothing() -> TestResult {
	let mut sessions = listing::<Session>(INDEX_SNAPSHOT)?;

	assert!(!apply(&mut sessions, INDEX_SNAPSHOT)?);
	assert!(apply(&mut sessions, SESSION_WORKING)?);
	assert!(!apply(&mut sessions, SESSION_WORKING)?);

	return Ok(());
}

#[test]
fn a_session_that_leaves_the_index_leaves_the_list() -> TestResult {
	let mut sessions = listing::<Session>(INDEX_SNAPSHOT)?;

	assert!(apply(&mut sessions, SESSION_REMOVED)?);
	assert_eq!(sessions.entries, []);
	assert!(!apply(&mut sessions, SESSION_REMOVED)?, "it left already");

	return Ok(());
}

#[test]
fn a_snapshot_replaces_the_entries() -> TestResult {
	let mut sessions = listing::<Session>(INDEX_SNAPSHOT)?;
	apply(&mut sessions, SESSION_NEW)?;

	assert!(apply(&mut sessions, INDEX_SNAPSHOT)?);
	assert_eq!(identifiers(&sessions), ["session-1"]);

	return Ok(());
}

#[test]
fn an_update_of_another_topic_changes_nothing() -> TestResult {
	let mut sessions = listing::<Session>(INDEX_SNAPSHOT)?;

	assert!(!apply(&mut sessions, AGENT_INSTALLED)?);
	assert!(!apply(&mut sessions, r#"{ "kind": "index/hologram" }"#)?);

	return Ok(());
}

#[test]
fn an_agent_that_is_installed_takes_the_place_of_the_missing_one() -> TestResult {
	let mut agents = listing::<Agent>(AGENTS_SNAPSHOT)?;
	assert_eq!((&agents.entries[0].state, &agents.entries[0].version), (&AgentState::Missing, &None));

	assert!(apply(&mut agents, AGENT_INSTALLED)?);

	assert_eq!(agents.entries.len(), 2, "the other agent stays");
	assert_eq!(agents.entries[0].state, AgentState::Installed);
	assert_eq!(agents.entries[0].version.as_deref(), Some("2.1.332"));

	return Ok(());
}

#[test]
fn the_projects_follow_what_is_added_and_removed() -> TestResult {
	let mut projects = listing::<Project>(PROJECTS_SNAPSHOT)?;
	assert_eq!(projects.entries[0].name, "jade");

	assert!(apply(&mut projects, PROJECT_ADDED)?);
	assert!(apply(&mut projects, PROJECT_REMOVED)?);

	assert_eq!(projects.entries.len(), 1);
	assert_eq!(projects.entries[0].name, "rune");

	return Ok(());
}

#[test]
fn the_settings_of_the_host_come_after_those_of_the_plugins() -> TestResult {
	let host = |version: &str| {
		return json!({ "plugin": HOST_SETTINGS, "version": version, "builtIn": true, "settings": [] });
	};

	let mut snapshot: Value = serde_json::from_str(SETTINGS_SNAPSHOT)?;
	snapshot["host"] = host("1");

	let mut settings = listing::<PluginSettings>(&snapshot.to_string())?;
	assert_eq!(settings.entries.len(), 3);
	assert_eq!(settings.entries[2].plugin.as_str(), HOST_SETTINGS);

	let mut changed = host("2");
	changed["kind"] = json!("settings/host");

	assert!(apply(&mut settings, &changed.to_string())?);
	assert_eq!(settings.entries.len(), 3);
	assert_eq!(settings.entries[2].version, "2");

	return Ok(());
}

#[test]
fn the_settings_of_a_plugin_are_replaced_whole() -> TestResult {
	let mut plugins = listing::<PluginSettings>(SETTINGS_SNAPSHOT)?;

	assert!(apply(&mut plugins, SETTINGS_CHANGED)?);
	assert_eq!(plugins.entries.len(), 2, "the change replaced the settings of Pi");

	let variables = plugins.entries[1]
		.settings
		.iter()
		.find(|setting| return setting.key == "environment")
		.map(|setting| return &setting.control);

	let Some(SettingControl::Variables(variables)) = variables else {
		return Err("Pi has no variables".into());
	};

	assert_eq!(variables.value.get("JADE_PROOF").map(String::as_str), Some("1"));

	return Ok(());
}
