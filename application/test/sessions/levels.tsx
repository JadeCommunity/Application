import type { SampleSession } from "../../src/sessions/samples";

import { host } from "nsh";

import { requests } from "../../src/sessions/fixtures";
import { agentMessage, personMessage } from "../../src/sessions/messages";
import { createSamples } from "../../src/sessions/samples";
import { openWindow } from "../../src/window";

const base = {
	host: "MacBook Pro",
	project: "Jade",
	agent: "pi",
	state: "active",
	ageMinutes: 3,
	linesAdded: 0,
	linesRemoved: 0,
} as const;

const session = (identifier: string, title: string, changes: Partial<SampleSession> = {}): SampleSession => ({
	...base,
	identifier,
	title,
	transcript: [personMessage("1", "Go on with this."), agentMessage("2", "I started the others, and wait for them.")],
	...changes,
});

/** The sessions of a round, as a supervisor starts them. */
const round = [
	["permission", "T-0186 A permission shows what it approves", "waiting", 6],
	["images", "T-0169 Images in the composer and the conversation", "waiting", 2],
	["ring", "T-0182 Ring as a button, and the line of the sidebar", "working", 8],
	["queue", "T-0195 The queue in the composer", "working", 12],
	["less", "T-0175 Less code in Application", "working", 21],
	["notifications", "T-0030 Notifications", "active", 60],
	["host-queue", "T-0021 The queue in the host", "active", 38],
] as const;

/** Sessions that each started the next one. The last of them has that state. */
function chain(name: string, titles: readonly string[], state: SampleSession["state"]): SampleSession[] {
	return titles.map((title, index) =>
		session(`${name}-${index + 1}`, title, {
			parent: index === 0 ? undefined : `${name}-${index}`,
			state: index === titles.length - 1 ? state : "active",
			ageMinutes: index === titles.length - 1 ? 4 : 9,
		}),
	);
}

const samples = createSamples(
	[
		session("round", "Round 6 of Jade", { state: "working" }),
		...round.map(([identifier, title, state, ageMinutes]) =>
			session(identifier, title, { parent: "round", state, ageMinutes }),
		),
		...chain("two", ["Documentation of the settings", "Pictures for the pages"], "working"),
		...chain("three", ["Release 0.6", "Checks on Linux", "A test that fails sometimes"], "waiting"),
		...chain(
			"five",
			[
				"Port to Windows",
				"Files and paths",
				"Long paths",
				"Names that Windows keeps",
				"A name with a dot at its end",
				"The tests of CON and NUL",
			],
			"waiting",
		),
		session("five-other", "Sockets", { parent: "five-1", state: "working" }),
		session("five-under-other", "Named pipes", { parent: "five-other", state: "working" }),
		session("alone", "Write the threat model", { project: "Documentation", linesAdded: 24, linesRemoved: 9 }),
		session("settled", "Round 5 of Jade", { state: "settled", ageMinutes: 900 }),
		session("settled-under", "T-0140 Icons", { parent: "settled", state: "settled", ageMinutes: 950 }),
	],
	{
		requests: {
			permission: requests.shell.slice(0, 1),
			images: requests.shell.slice(0, 1),
			"three-3": requests.shell.slice(0, 1),
			"five-6": requests.shell.slice(0, 1),
		},
	},
);

host.on<string>("endTurn", (identifier) => samples.endTurn(identifier));

// Sessions whose agents started others, up to five levels deep.
await openWindow(samples);
