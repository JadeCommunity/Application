// oxlint-disable-next-line import/no-unassigned-import -- The import only registers the font that Icon names.
import "@jade/icons/lucide.woff2";

import type { SampleSession } from "../../src/sessions/samples";
import type { HostUsage } from "jade-client";

import { host, mount } from "nsh";
import { Window } from "nsh/desktop";

import { Application } from "../../src/application";
import { WINDOW_BUTTONS_OFFSET } from "../../src/components/molecules/panel-header/measures";
import { listenToLinks } from "../../src/links/system";
import { openPreferences } from "../../src/preferences/state";
import { agentMessage, personMessage } from "../../src/sessions/messages";
import { createSamples } from "../../src/sessions/samples";
import { viewRegistry } from "../../src/views/registry";
import { files } from "../views/views";

const contextWindow = 200_000;

function session(title: string, usage?: HostUsage): SampleSession {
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

const preferences = await openPreferences("Default");

viewRegistry.register(files);

// The test plays the agent of the first session.
host.on<HostUsage>("usage", (usage) => samples.setUsage("Changing", usage));

// The application with sessions whose agents say all, a part or nothing of their usage.
mount(() => (
	<Window
		id="main"
		title="Jade"
		titleBar={{ style: "hidden", controlsOffset: WINDOW_BUTTONS_OFFSET }}
		defaultSize={{ width: 1200, height: 780 }}
		minSize={{ width: 720, height: 480 }}
	>
		<Application profile="Default" sessions={samples} preferences={preferences} listenToLinks={listenToLinks} />
	</Window>
));
