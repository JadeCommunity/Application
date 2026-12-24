use super::Failure;
use jade_host::environment::HostEnvironment;
use jade_host::plugin::PluginHost;
use jade_host::plugin::PluginLimits;
use serde_json::Value;
use serde_json::json;
use std::fs;
use std::io;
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

/// The folder of the plugin, in the state directory.
const FOLDER: &str = "scripted";

/// The agents, each with its name. The plugin says of `old` that its version is not supported, and of `signed-out` that the
/// person has to sign in. The program of `missing` is not there.
const AGENTS: [(&str, &str); 5] =
	[("claude-code", "Claude Code"), ("pi", "Pi"), ("old", "Old"), ("signed-out", "Signed out"), (MISSING, "Missing")];

const MISSING: &str = "missing";

/// The file that an agent writes in the folder where it runs, which tells a test where that is.
const PROCESS_FILE: &str = "process";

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

/// Loads the plugin of the scripted agents, from a copy in `state_directory`.
pub fn load(state_directory: &Path, environment: &HostEnvironment) -> Result<PluginHost, Failure> {
	let component = built("wasm32-wasip2/debug/jade_test_plugin_scripted.wasm")?;
	let agent = built("debug/jade-scripted-agent")?;

	let plugins = state_directory.join(FOLDER).join("plugins");
	let plugin = plugins.join(PLUGIN);

	fs::create_dir_all(&plugin)?;
	fs::copy(component, plugin.join("plugin.wasm"))?;
	fs::write(plugin.join("plugin.toml"), manifest(&agent, state_directory))?;

	// The host asks an agent for its models before any session starts.
	for (agent, _) in AGENTS {
		if !script(state_directory, agent).exists() {
			write_script(state_directory, agent, Turn::Ends)?;
		}
	}

	let host = PluginHost::load(&plugins, PluginLimits::default(), environment.clone())?;

	if !host.failures().is_empty() {
		return Err(format!("the scripted plugin does not load: {:?}", host.failures()).into());
	}

	return Ok(host);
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
host_api_version = "0.6.0"
exports = ["driver"]
component = "plugin.wasm"
{agents}"#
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
			line(&json!({ "type": "options", "model": "small" })),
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
		"configure": [line(&json!({ "type": "options", "model": "large" }))],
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
			{ "value": "large", "name": "Large" },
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

/// A step that prints a line of the protocol of the scripted agent.
fn line(content: &Value) -> Value {
	return json!({ "print": content.to_string() });
}
