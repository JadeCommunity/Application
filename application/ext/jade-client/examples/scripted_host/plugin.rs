use super::Failure;
use jade_host::agent::SECRET_VARIABLE;
use jade_host::configuration::Configuration;
use jade_host::configuration::ConfigurationError;
use jade_host::environment::HostEnvironment;
use jade_host::plugin::PluginHost;
use jade_host::plugin::PluginLimits;
use jade_host::session_store::StoredSettings;
use serde_json::Value;
use serde_json::json;
use std::fs;
use std::fs::Permissions;
use std::io;
use std::os::unix::fs::PermissionsExt;
use std::path::Path;
use std::path::PathBuf;

/// What the scripted agent does with a prompt.
#[derive(Debug, Clone, Copy)]
pub enum Turn {
	/// It asks for a permission, and waits. The answer ends the turn.
	Asks,

	/// It asks a question that also takes a text, and waits. The answer ends the turn.
	AsksQuestion,

	/// It answers a part, and goes on until the session ends.
	GoesOn,

	/// It answers and ends the turn.
	Ends,
}

const PLUGIN: &str = "scripted";

/// A plugin with one agent, so with the standard settings of one. Its program is not there.
const SINGLE: &str = "single";

/// A plugin that the host cannot load.
const BROKEN: &str = "broken";

/// What the configuration file says. The value of `limit` is not valid.
const CONFIGURATION: &str = r#"
[plugins.scripted.settings]
greeting = "Hello from the file"
limit = 300
"#;

/// The settings that the plugin declares, one of each type.
const SETTINGS: &str = r#"
[[settings]]
key = "greeting"
title = "Greeting"
description = "What the agent says first."
type = "text"
default = "Hello"

[[settings]]
key = "tone"
title = "Tone"
type = "text"
default = "calm"
choices = [{ value = "calm", label = "Calm" }, { value = "loud", label = "Loud" }]

[[settings]]
key = "limit"
title = "Limit"
type = "integer"
default = 20
minimum = 1
maximum = 100

[[settings]]
key = "speed"
title = "Speed"
type = "number"
default = 0.5
minimum = 0
maximum = 1

[[settings]]
key = "verbose"
title = "Verbose"
type = "boolean"
default = false
"#;

/// The folder of the plugin, in the state directory.
const FOLDER: &str = "scripted";

/// The agents, each with its name. The plugin says of `old` that its version is not supported, and of `signed-out` that the
/// person has to sign in. The program of `missing` is not there.
const AGENTS: [(&str, &str); 5] =
	[("claude-code", "Claude Code"), ("pi", "Pi"), ("old", "Old"), ("signed-out", "Signed out"), (MISSING, "Missing")];

const MISSING: &str = "missing";

/// The file that an agent writes in the folder where it runs, which tells a test where that is.
const PROCESS_FILE: &str = "process";

/// The file with the secret of the agent that started last in a folder, by which the samples ask the host in its name.
pub const SECRET_FILE: &str = "secret";

/// The time between two parts of an answer.
const PAUSE_MILLISECONDS: u32 = 50;

/// Where `application:scripted-host` builds the plugin and the agent of Host.
fn built(file: &str) -> Result<PathBuf, String> {
	let path = Path::new(env!("CARGO_MANIFEST_DIR"))
		.join("../../../target/scripted")
		.join(file);

	return path.canonicalize().map_err(|error| {
		return format!("{}: {error}. Build it with `devenv tasks run application:scripted-host`", path.display());
	});
}

/// The file with the steps of an agent, which reads it when it starts.
fn script(state_directory: &Path, agent: &str) -> PathBuf {
	return state_directory.join(FOLDER).join(format!("{agent}.json"));
}

/// What the configuration file of the host would say.
pub fn configuration() -> Result<Configuration, ConfigurationError> {
	return Configuration::parse(CONFIGURATION);
}

/// Loads the plugins from a copy in `state_directory`, with their settings from the configuration and from `stored`, the
/// values that the profile keeps.
pub fn load(
	state_directory: &Path,
	environment: &HostEnvironment,
	configuration: &Configuration,
	stored: &StoredSettings,
) -> Result<PluginHost, Failure> {
	let agent = write_agent(state_directory)?;
	let plugins = state_directory.join(FOLDER).join("plugins");

	write_plugin(&plugins.join(PLUGIN), &manifest(&agent, state_directory))?;
	write_plugin(&plugins.join(SINGLE), &single_manifest())?;

	fs::create_dir_all(plugins.join(BROKEN))?;
	fs::write(plugins.join(BROKEN).join("plugin.toml"), format!("identifier = \"{BROKEN}\""))?;

	// The host asks an agent for its models before any session starts.
	for (agent, _) in AGENTS {
		if !script(state_directory, agent).exists() {
			write_script(state_directory, agent, Turn::Ends)?;
		}
	}

	let mut host = PluginHost::load(&plugins, PluginLimits::default(), environment.clone())?;

	if host.failures().len() != 1 {
		return Err(format!("only the broken plugin does not load: {:?}", host.failures()).into());
	}

	host.configure(configuration, stored);

	return Ok(host);
}

/// Writes the program of the agents, which keeps the secret of its session in the folder where it runs. The host hides that
/// in all that an agent says, so a file is the one way to it.
fn write_agent(state_directory: &Path) -> Result<PathBuf, Failure> {
	let path = state_directory.join(FOLDER).join("agent");

	let script = format!(
		"#!/bin/sh\nprintf '%s' \"${SECRET_VARIABLE}\" > {SECRET_FILE}\nexec '{}' \"$@\"\n",
		built("debug/jade-scripted-agent")?.display(),
	);

	fs::create_dir_all(state_directory.join(FOLDER))?;
	fs::write(&path, script)?;
	fs::set_permissions(&path, Permissions::from_mode(0o700))?;

	return Ok(path);
}

/// Writes the scripted plugin to `folder`, with another manifest.
fn write_plugin(folder: &Path, manifest: &str) -> Result<(), Failure> {
	let component = built("wasm32-wasip2/debug/jade_test_plugin_scripted.wasm")?;

	fs::create_dir_all(folder)?;
	fs::copy(component, folder.join("plugin.wasm"))?;
	fs::write(folder.join("plugin.toml"), manifest)?;

	return Ok(());
}

fn single_manifest() -> String {
	return format!(
		r#"
identifier = "{SINGLE}"
name = "Single"
version = "0.2.0"
host_api_version = "0.7.0"
exports = ["driver"]
component = "plugin.wasm"

[[agents]]
identifier = "{SINGLE}"
name = "Single"
program = "no-single-agent"
install_hint = "Build it too."
"#
	);
}

fn manifest(agent: &Path, state_directory: &Path) -> String {
	let agents: String = AGENTS
		.iter()
		.map(|(identifier, name)| {
			return format!(
				r#"
[[agents]]
identifier = "{identifier}"
name = "{name}"
program = "{program}"
arguments = ["--script", "{script}"]
install_hint = "Build it first."
session_tools = true
"#,
				program = if *identifier == MISSING { "no-such-agent".into() } else { agent.display().to_string() },
				script = script(state_directory, identifier).display(),
			);
		})
		.collect();

	return format!(
		r#"
identifier = "{PLUGIN}"
name = "Scripted"
version = "0.1.0"
host_api_version = "0.7.0"
exports = ["driver"]
component = "plugin.wasm"
{agents}
{SETTINGS}"#
	);
}

/// Gives `agent` the steps of `turn`, from its next start on.
pub fn write_script(state_directory: &Path, agent: &str, turn: Turn) -> io::Result<()> {
	let steps = match turn {
		Turn::Asks => vec![line(&json!({ "type": "ask" }))],
		Turn::AsksQuestion => vec![line(&json!({ "type": "question", "takesText": true }))],
		Turn::GoesOn => vec![line(&json!({ "type": "text", "text": "I am on it." }))],
		Turn::Ends => vec![
			line(&json!({ "type": "text", "text": "Done." })),
			line(&json!({ "type": "done", "reason": "turnEnded" })),
		],
	};

	let pause = json!({ "sleep": PAUSE_MILLISECONDS });

	let steps = json!({
		// The host ends an agent that writes nothing when it starts.
		"start": [
			line(&json!({ "type": "session", "identifier": "scripted" })),
			line(&json!({ "type": "options", "model": "small", "images": images() })),
			{ "processFile": PROCESS_FILE },
		],
		"models": [line(&offer(agent))],
		"prompt": steps,
		"answer": [
			line(&json!({ "type": "text", "text": "Thank" })),
			pause,
			line(&json!({ "type": "text", "text": " you" })),
			pause,
			line(&json!({ "type": "text", "text": "." })),
			line(&json!({ "type": "done", "reason": "turnEnded" })),
		],
		"cancel": [line(&json!({ "type": "done", "reason": "cancelled" }))],

		// The agent does not read which value it got.
		"configure": [line(&json!({ "type": "options", "model": "large", "images": images() }))],
	});

	// An agent can start while its steps change, so it finds the old ones or the new ones, and never half of a file.
	let path = script(state_directory, agent);
	let incoming = path.with_extension("incoming");

	fs::write(&incoming, steps.to_string())?;

	return fs::rename(incoming, path);
}

/// What `agent` offers a new session. The models are those that the plugin gives the option of a session. As with the real
/// agents, only Claude Code has permission modes.
fn offer(agent: &str) -> Value {
	let mut offer = json!({
		"type": "models",
		"models": [
			{
				"value": "small",
				"name": "Small",
				"efforts": [{ "value": "low", "name": "Low" }, { "value": "high", "name": "High" }],
				"defaultEffort": "low",
			},
			{ "value": "large", "name": "Large", "images": images() },
		],
	});

	if agent == "claude-code" {
		offer["modes"] = json!([
			{ "value": "ask", "name": "Ask" },
			{ "value": "everything", "name": "Everything", "unrestricted": true },
		]);
		offer["defaultMode"] = json!("ask");
	}

	return offer;
}

/// The images that the model `large` takes. The other one takes none.
fn images() -> Value {
	return json!({ "mediaTypes": ["image/png", "image/jpeg"] });
}

/// A step that prints a line of the protocol of the scripted agent.
fn line(content: &Value) -> Value {
	return json!({ "print": content.to_string() });
}
