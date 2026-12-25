import type { SampleSession } from "../../src/sessions/samples";
import type { Usage } from "jade-client";

import { host } from "nsh";

import { agentMessage, personMessage } from "../../src/sessions/messages";
import { createSamples } from "../../src/sessions/samples";
import { viewRegistry } from "../../src/views/registry";
import { openWindow } from "../../src/window";
import { files } from "../views/views";

const contextWindow = 200_000;

function session(title: string, usage?: Usage): SampleSession {
	return {
		identifier: title,
		project: "Application",
		title,
		host: "MacBook Pro",
		agent: "pi",
		state: "active",
		ageMinutes: 0,
		linesAdded: 0,
		linesRemoved: 0,
		transcript: [personMessage("1", "Go on."), agentMessage("2", "Done.")],
		usage,
	};
}

const samples = createSamples([
	session("Changing", { usedTokens: 10_000, contextWindow, cost: { amount: 0.04, currency: "USD" } }),
	session("A title that is much longer than the room that the smallest window has for it in the header", {
		usedTokens: 100_000,
		contextWindow,
	}),
	session("Unknown window", { usedTokens: 12_345 }),
	session("Unknown tokens", { contextWindow }),
	session("Cost alone", { cost: { amount: 0.0042, currency: "USD" } }),
	session("Without usage"),
]);

viewRegistry.register(files);

// The test plays the agent of the first session.
host.on<Usage>("usage", (usage) => samples.setUsage("Changing", usage));

// The application with sessions whose agents say all, a part or nothing of their usage.
await openWindow(samples);
