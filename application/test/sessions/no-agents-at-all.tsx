import { createSamples } from "../../src/sessions/samples";
import { openWindow } from "../../src/window";

// A host whose only plugin did not load, so it has no agent.
await openWindow(
	createSamples([], {
		agents: [],
		plugins: { all: [], failed: [{ plugin: "weather", reason: "the plugin needs a newer host" }] },
	}),
);
