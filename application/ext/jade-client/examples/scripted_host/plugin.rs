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
	/// It asks for a permission, and waits.
	Asks,

	/// It answers a part, and goes on until the session ends.
	GoesOn,

	/// It answers and ends the turn.
	Ends,
}

const PLUGIN: &str = "scripted";

/// The file with the steps of the agent, in the state directory. An agent reads it when it starts.
const SCRIPT: &str = "scripted/script.json";

/// Where `application:scripted-host` builds the plugin and the agent of Host.
fn built(file: &str) -> Result<PathBuf, String> {
	let path = Path::new(env!("CARGO_MANIFEST_DIR"))
		.join("../../../target/scripted")
		.join(file);

	return path.canonicalize().map_err(|error| {
		return format!("{}: {error}. Build it with `devenv tasks run application:scripted-host`", path.display());
	});
}

/// Loads the plugin of the scripted agent, from a copy in `folder`.
pub fn load(folder: &Path, environment: &HostEnvironment) -> Result<PluginHost, Failure> {
	let component = built("wasm32-wasip2/debug/jade_test_plugin_scripted.wasm")?;
	let agent = built("debug/jade-scripted-agent")?;

	let plugins = folder.join("plugins");
	let plugin = plugins.join(PLUGIN);

	fs::create_dir_all(&plugin)?;
	fs::copy(component, plugin.join("plugin.wasm"))?;
	fs::write(plugin.join("plugin.toml"), manifest(&agent, &folder.join("script.json")))?;

	let host = PluginHost::load(&plugins, PluginLimits::default(), environment.clone())?;

	if !host.failures().is_empty() {
		return Err(format!("the scripted plugin does not load: {:?}", host.failures()).into());
	}

	return Ok(host);
}

fn manifest(agent: &Path, script: &Path) -> String {
	let agents: String = [("claude-code", "Claude Code"), ("pi", "Pi")]
		.iter()
		.map(|(identifier, name)| {
			return format!(
				r#"
[[agents]]
identifier = "{identifier}"
name = "{name}"
program = "{program}"
arguments = ["--script", "{script}"]
"#,
				program = agent.display(),
				script = script.display(),
			);
		})
		.collect();

	return format!(
		r#"
identifier = "{PLUGIN}"
name = "Scripted"
version = "0.1.0"
host_api_version = "0.5.0"
exports = ["driver"]
component = "plugin.wasm"
{agents}"#
	);
}

/// Gives the agents that start from now on the steps of `turn`.
pub fn write_script(state_directory: &Path, turn: Turn) -> io::Result<()> {
	let steps = match turn {
		Turn::Asks => vec![line(&json!({ "type": "ask" }))],
		Turn::GoesOn => vec![line(&json!({ "type": "text", "text": "I am on it." }))],
		Turn::Ends => vec![line(&json!({ "type": "text", "text": "Done." })), line(&json!({ "type": "done" }))],
	};

	let script = json!({
		// The host ends an agent that writes nothing when it starts.
		"start": [line(&json!({ "type": "session", "identifier": "scripted" }))],
		"prompt": steps,
	});

	return fs::write(state_directory.join(SCRIPT), script.to_string());
}

/// A step that prints a line of the protocol of the scripted agent.
fn line(content: &Value) -> Value {
	return json!({ "print": content.to_string() });
}
