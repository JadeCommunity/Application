import type { Agent } from "jade-client";

import { agents } from "../../src/sessions/fixtures";
import { createSamples } from "../../src/sessions/samples";
import { openWindow } from "../../src/window";

const [claudeCode, pi] = agents;

const unable: Agent[] = [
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
await openWindow(createSamples([], { agents: unable, refreshedAgents: [unable[0], pi] }));
