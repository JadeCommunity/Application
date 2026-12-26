import type { SampleSession } from "../../src/sessions/samples";
import type { MessageSender, QueuedPrompt, TranscriptEntry } from "jade-client";

import { host } from "nsh";

import { agentMessage, personMessage } from "../../src/sessions/messages";
import { createSamples } from "../../src/sessions/samples";
import { openWindow } from "../../src/window";

const base = {
	host: "MacBook Pro",
	project: "Application",
	agent: "pi",
	state: "active",
	ageMinutes: 0,
	linesAdded: 0,
	linesRemoved: 0,
} as const;

const TITLE = "Round 6";

const line = (purpose: string) => `The line of the host about a ${purpose}.`;

/** What the agent of a session gets from others: a text of each one. */
const written = (identifier: string, senders: (MessageSender & { text: string })[]): TranscriptEntry => ({
	type: "message",
	identifier,
	role: "user",
	content: senders.map(({ purpose, text }) => ({
		type: "text",
		text: `${line(purpose)}

${text}`,
	})),
	senders: senders.map(({ session, purpose, turn }) => ({ session, purpose, turn })),
});

/** The agent of a session started another one. */
const start = (session: string, title: string): TranscriptEntry => ({
	type: "toolCall",
	identifier: `start-${session}`,
	title: `Start a session: ${title}`,
	category: "other",
	status: "completed",
	content: [{ type: "text", text: `Started as the session ${session}.` }],
	locations: [],
	startedSession: session,
});

const BRIEF = [
	"# T-0171: Effect, tsdown and less code in Plugins",
	"Goal: the plugins build with **tsdown** and use Effect 4, with less code than today.",
	"- Work only in the worktree of your brief.\n- Commit in small steps, each with its checks green.",
	"Run `devenv tasks run plugins:test` before you report.",
].join("\n\n");

const REPORT = [
	"The host now queues a prompt that arrives during a turn. Both pull requests are open, with checks passing.",
	"## Pull requests",
	"- Host: https://github.com/JadeCommunity/Host/pull/113, four commits.\n- Plugins: pull request 18, three commits.",
].join("\n\n");

const session = (identifier: string, title: string, changes: Partial<SampleSession> = {}): SampleSession => ({
	...base,
	identifier,
	title,
	transcript: [],
	...changes,
});

const prompt = (message: string, text: string, sender?: MessageSender): QueuedPrompt => ({
	message,
	content: [
		{
			type: "text",
			text: sender
				? `${line(sender.purpose)}

${text}`
				: text,
		},
	],
	senders: sender ? [sender] : [],
});

const samples = createSamples(
	[
		session("round", TITLE, {
			transcript: [
				personMessage("1", "Go on with round 6. Tell me only what I have to decide."),
				start("queue", "T-0021 The queue in the host"),
				agentMessage("2", "Three sessions have their briefs, each with a worktree of its own."),
				start("gone", "T-0099 A session that is gone"),
				agentMessage("2b", "One of them is gone."),
				written("3", [
					{
						session: "queue",
						purpose: "report",
						turn: {
							startedAt: 0,
							endedAt: 3_964_000,
							stopReason: "turnEnded",
							cost: { amount: 14.41, currency: "USD" },
						},
						text: REPORT,
					},
					{ session: "plugins", purpose: "report", turn: { startedAt: 0, endedAt: 95_000 }, text: "It wrote nothing." },
					{
						session: "plugins",
						purpose: "report",
						turn: { startedAt: 0, endedAt: 8_000, stopReason: "cancelled" },
						text: "I began with the build.",
					},
					{ session: "gone", purpose: "report", text: "It wrote nothing." },
				]),
				agentMessage("4", "**T-0021 is in main.** A message that you send while an agent works now waits."),
				written("5", [
					{
						session: "plugins",
						purpose: "message",
						text: "Does `tsdown` replace Vite in every package, or only in the SDK?",
					},
				]),
				agentMessage("6", "In every package. I told it."),
			],
		}),
		session("plugins", "T-0171 Effect, tsdown and less code in Plugins", {
			parent: "round",
			transcript: [
				written("1", [{ session: "round", purpose: "brief", text: BRIEF }]),
				agentMessage("2", "I read the brief and begin with the build."),
				written("3", [{ session: "round", purpose: "message", text: "In every package." }]),
				agentMessage("4", "Then the SDK goes first."),
			],
		}),
		session("queue", "T-0021 The queue in the host", { parent: "round" }),
		session("busy", "Reports and prompts wait", { state: "working", transcript: [personMessage("1", "Go on.")] }),
		session("reported", "Only reports wait", { state: "working", transcript: [personMessage("1", "Go on.")] }),
		session("paused", "Stopped, with a report", { transcript: [personMessage("1", "Go on.")] }),
	],
	{
		queues: {
			busy: {
				prompts: [
					prompt("own", "Merge the first one before the others."),
					prompt("other", "Which of both do I take?", { session: "plugins", purpose: "message" }),
				],
				reports: ["queue", "plugins"],
			},
			reported: { prompts: [], reports: ["queue"] },
			paused: { prompts: [], reports: ["queue"], paused: "turnNotFinished" },
		},
	},
);

host.on<string>("endTurn", (identifier) => samples.endTurn(identifier));

// Sessions whose agents write to each other: a brief, messages and reports, also those that wait.
await openWindow(samples);
