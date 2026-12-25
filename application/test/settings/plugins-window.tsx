import type { SamplePlugins } from "../../src/plugins/samples";
import type { Agent, RequestFailure, Setting, Unknown } from "jade-client";

import { host } from "nsh";

import { agents, standardSettings } from "../../src/sessions/fixtures";
import { createSamples } from "../../src/sessions/samples";
import { openWindow } from "../../src/window";

const [claudeCode, pi] = agents;

/** One setting of each kind, all made up. The last one is of a newer host. */
const declared: Setting[] = [
	{
		key: "permissions",
		title: "Permissions",
		description: "What the agent does before it changes a file.",
		source: "default",
		control: {
			type: "text",
			value: "ask",
			default: "ask",
			choices: [
				{ value: "ask", label: "Ask first" },
				{ value: "accept", label: "Accept" },
			],
		},
	},
	{
		key: "temperature",
		title: "Temperature",
		description: "How much the answers vary.",
		source: "profile",
		control: { type: "number", value: 0.7, default: 0.5, minimum: 0, maximum: 1 },
	},
	{
		key: "turns",
		title: "Turns",
		description: "The agent stops after this many.",
		source: "default",
		control: { type: "integer", value: 20, default: 20, minimum: 1, maximum: 100 },
		problem: "300 is above the maximum 100",
	},
	{
		key: "telemetry",
		title: "Telemetry",
		description: "Sends how long each turn took.",
		source: "profile",
		control: { type: "boolean", value: true, default: false },
	},
	{ key: "color", title: "Color", source: "default", control: { type: "color" as Unknown } },
];

const [program, , environment] = standardSettings("pi");

const plugins: SamplePlugins = {
	all: [
		{ plugin: "claude-code", version: "0.1.0", builtIn: true, settings: standardSettings("claude") },
		{
			plugin: "pi",
			version: "0.1.0",
			builtIn: true,
			settings: [
				{ ...program, source: "file", problem: "the program cannot be empty" },
				{
					key: "arguments",
					title: "Arguments",
					source: "file",
					control: { type: "arguments", value: ["--extension", "/Users/person/Developer/Pi extensions/review.ts"] },
				},
				{
					...environment,
					source: "file",
					control: { type: "variables", value: { PI_REGION: "made-up-region" } },
				},
			],
		},
		{
			plugin: "assistant",
			version: "1.2.0",
			builtIn: false,
			settings: [...declared, ...standardSettings("assistant")],
		},
	],
	failed: [
		{ plugin: "weather", reason: "the plugin needs version 0.9.0 of the interface of the host, which has 0.6.0" },
	],
};

const missing: Agent = {
	identifier: "assistant",
	name: "Assistant",
	plugin: "assistant",
	state: "missing",
	hint: "Install Assistant with `brew install assistant`, then sign in with `assistant login`.",
};

const samples = createSamples([], {
	agents: [claudeCode, { ...pi, state: "signInRequired", hint: "Run `pi` and use `/login`." }, missing],
	refreshedAgents: [claudeCode, pi, { ...missing, state: "versionUnsupported", version: "0.3.0", hint: "Update it." }],
	plugins,
});

host.on<RequestFailure | undefined>("fail", (failure) => samples.setFailure(failure));
host.on<boolean>("hold", (isHeld) => samples.setHeld(isHeld));

// Plugins with settings of every kind, in every state, for the page of the plugins.
await openWindow(samples);
