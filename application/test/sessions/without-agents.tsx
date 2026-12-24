import "@jade/icons/lucide.woff2";

import type { HostAgent } from "jade-client";

import { mount } from "nsh";
import { Window } from "nsh/desktop";

import { Application } from "../../src/application";
import { WINDOW_BUTTONS_OFFSET } from "../../src/components/molecules/panel-header/measures";
import { listenToLinks } from "../../src/links/system";
import { openPreferences } from "../../src/preferences/state";
import { agents } from "../../src/sessions/fixtures";
import { createSamples } from "../../src/sessions/samples";

const preferences = await openPreferences("Default");

const [claudeCode, pi] = agents;

const unable: HostAgent[] = [
	{
		...claudeCode,
		state: "missing",
		models: [],
		modes: [],
		hint: "Install Claude Code with `curl -fsSL https://claude.ai/install.sh | bash`, then sign in with `claude auth login`.",
	},
	{ ...pi, state: "signInRequired", models: [], hint: "Run `pi` and use `/login`." },
];

// The first time that a person opens the application, on a computer whose agents cannot start. They sign in to Pi before
// the host looks again.
mount(() => (
	<Window
		id="main"
		title="Jade"
		titleBar={{ style: "hidden", controlsOffset: WINDOW_BUTTONS_OFFSET }}
		defaultSize={{ width: 1200, height: 780 }}
		minSize={{ width: 720, height: 480 }}
	>
		<Application
			profile="Default"
			sessions={createSamples([], { agents: unable, refreshedAgents: [unable[0], pi] })}
			preferences={preferences}
			listenToLinks={listenToLinks}
		/>
	</Window>
));
