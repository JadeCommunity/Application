import type { HostLink } from "../../src/host/link";
import type { SampleSession } from "../../src/sessions/samples";
import type { SessionSource } from "../../src/sessions/source";
import type { Agent, HostState } from "jade-client";

import { signal } from "nsh";

import { agents, newProjects, requests, sessions } from "../../src/sessions/fixtures";
import { agentMessage, personMessage } from "../../src/sessions/messages";
import { createSamples } from "../../src/sessions/samples";

/** A state of the application in which something is empty. */
export type Place = { name: string; source: () => SessionSource };

const [claudeCode, pi] = agents;

const unready: Agent[] = [
	{
		...claudeCode,
		state: "missing",
		models: [],
		modes: [],
		hint: "Install Claude Code with `curl -fsSL https://claude.ai/install.sh | bash`, then sign in with `claude auth login`.",
	},
	{ ...pi, state: "signInRequired", models: [], hint: "Run `pi` and use `/login`." },
];

const linkOf = (state: HostState): HostLink => ({
	state: signal(state),
	notice: signal<HostState | undefined>(state),
	tryAgain: () => {},
	openLog: () => {},
});

/** A source whose host says nothing yet. */
const silent = (state: HostState): SessionSource => ({
	...createSamples([], { projects: [], plugins: { all: [], failed: [] } }),
	isLoaded: signal(false),
	areAgentsLoaded: signal(false),
	host: linkOf(state),
});

/** A session that another one started, and that started none itself. */
const pair: SampleSession[] = [
	{
		identifier: "round",
		title: "Round 6 of Jade",
		project: "Jade",
		host: "MacBook Pro",
		agent: "pi",
		state: "active",
		ageMinutes: 3,
		linesAdded: 0,
		linesRemoved: 0,
		transcript: [personMessage("1", "Go on with the round."), agentMessage("2", "I started one session.")],
	},
	{
		identifier: "child",
		parent: "round",
		title: "The empty states",
		project: "Jade",
		host: "MacBook Pro",
		agent: "pi",
		state: "working",
		ageMinutes: 2,
		linesAdded: 0,
		linesRemoved: 0,
		transcript: [personMessage("1", "Do your brief."), agentMessage("2", "I drew three variants.")],
	},
];

const unreadable = (): SessionSource => {
	const samples = createSamples(sessions, { newProjects, requests });

	return {
		...samples,
		opened: (identifier) => ({
			...samples.opened(identifier),
			status: "failed",
			transcript: [],
			turn: undefined,
			waiting: [],
			failure: { reason: "other", message: "database disk image is malformed" } as never,
		}),
	};
};

export const places: readonly Place[] = [
	{
		name: "Pessoa nova",
		source: () => createSamples([], { projects: [], plugins: { all: [], failed: [] }, newProjects }),
	},
	{
		name: "Host não iniciou",
		source: () =>
			silent({
				kind: "notStarted",
				reason: "The host could not open its database.",
				logFile: "/Users/person/.local/state/jade/host.log",
			}),
	},
	{ name: "Conectando", source: () => silent({ kind: "connecting" }) },
	{
		name: "Sem agente pronto",
		source: () => createSamples([], { agents: unready, refreshedAgents: [unready[0], pi] }),
	},
	{ name: "Sessão sem outras", source: () => createSamples([...pair, ...sessions.slice(1)], { newProjects }) },
	{ name: "Conversa ilegível", source: unreadable },
];
