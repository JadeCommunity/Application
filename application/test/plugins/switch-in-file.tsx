import type { Agent, PluginSettings } from "jade-client";

import { agents, plugins, sessions } from "../../src/sessions/fixtures";
import { createSamples } from "../../src/sessions/samples";
import { openWindow } from "../../src/window";

const ofPi = ({ plugin }: Pick<Agent | PluginSettings, "plugin">) => plugin === "pi";

// The configuration file of the host turns Pi off, and Claude Code is as an older host has it, which has no switch.
await openWindow(
	createSamples(sessions, {
		agents: agents.map((agent) => (ofPi(agent) ? { ...agent, state: "pluginOff", models: undefined } : agent)),
		plugins: {
			...plugins,
			all: plugins.all.map((plugin) => ({
				...plugin,
				switch: ofPi(plugin) ? { enabled: false, source: "file" } : undefined,
			})),
		},
	}),
);
