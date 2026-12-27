import type { Agent, Session as HostSession, OpenSessionChanges, Project, TranscriptEntry } from "jade-client";

import { agents as sampleAgents } from "../../src/sessions/fixtures";

/** The sessions with a transcript, by how many entries it has. The first one is the one that opens at the start. */
export const LENGTHS = { short: 20, medium: 1000, long: 10_000 } as const;

export type Length = keyof typeof LENGTHS;

export const projects: Project[] = ["Application", "Host", "Plugins", "Database"].map((name) => ({
	identifier: name.toLowerCase(),
	name,
	folder: `/projects/${name}`,
	folderExists: true,
	worktrees: { newWorktree: false },
}));

export const agents: Agent[] = sampleAgents;

/** As many sessions as a person has after some months. The three with a transcript changed last, so they come first. */
export function createSessionList(count: number, settled: number): HostSession[] {
	const now = Date.now();
	const lengths = Object.keys(LENGTHS);

	return Array.from({ length: count }, (_, index) => ({
		identifier: lengths[index] ?? `session-${index}`,
		project: projects[index % projects.length].identifier,
		title: index < lengths.length ? `Transcript ${lengths[index]}` : `Session ${index} about the list of the files`,
		agent: index % 2 === 0 ? "claude-code" : "pi",
		state: index >= count - settled ? "settled" : "active",
		waitingForPerson: false,
		settlesAfterTurn: false,
		queuePaused: false,
		wokenTooOften: false,
		createdAt: now - index * 600_000,
		updatedAt: now - index * 600_000,
		linesAdded: index % 5,
		linesRemoved: index % 3,
	}));
}

const OUTPUT = Array.from({ length: 30 }, (_, line) => `test application::part_${line} ... ok`).join("\n");
const CODE = Array.from({ length: 12 }, (_, line) => `const value${line} = readValue(${line}, "list");`).join("\n");
const FILE = Array.from({ length: 40 }, (_, line) => `export const setting${line} = ${line};`).join("\n");

const ANSWER = `It has **two parts**, and both read the same list:

- The first one reads the file and keeps what it found in \`source/list.ts\`.
- The second one writes the list of the sessions, and says when it is done.

\`\`\`ts
${CODE}
\`\`\`

The tests pass, and the [guide](https://example.com/guide) says how to run them again.`;

/** Ten entries of a turn, as an agent leaves them: a thought, tool calls with their output, a change and an answer. */
function createTurn(turn: number): TranscriptEntry[] {
	const name = (part: string) => `${part}-${turn}`;
	const file = `/projects/Application/source/part-${turn}.ts`;
	const text = (content: string) => [{ type: "text" as const, text: content }];
	const call = (
		part: string,
		title: string,
		category: "read" | "execute" | "edit",
		output: string,
	): TranscriptEntry => ({
		type: "toolCall",
		identifier: name(part),
		title,
		category,
		status: "completed",
		content: text(output),
		locations: [file],
	});

	return [
		{
			type: "message",
			identifier: name("question"),
			role: "user",
			content: text(`Question ${turn}: what does this part do, and who calls it?`),
		},
		{
			type: "message",
			identifier: name("thought"),
			role: "assistant",
			content: [{ type: "thinking", text: "The part reads the list. I look for who calls it, and then at its tests." }],
		},
		call("read", `Read part-${turn}.ts`, "read", FILE),
		call("search", "rg --files-with-matches readValue", "execute", OUTPUT),
		call("edit", `Edit part-${turn}.ts`, "edit", ""),
		{
			type: "diff",
			identifier: name("change"),
			toolCall: name("edit"),
			path: file,
			oldText: FILE,
			newText: FILE.replace("= 20", "= 21"),
		},
		call("test", "bun test", "execute", OUTPUT),
		{ type: "message", identifier: name("answer"), role: "assistant", content: text(`Answer ${turn}. ${ANSWER}`) },
		{
			type: "message",
			identifier: name("thanks"),
			role: "user",
			content: text("Thank you. Go on with the next one."),
		},
		{ type: "message", identifier: name("next"), role: "assistant", content: text(`I go on with part ${turn + 1}.`) },
	];
}

/** All of an open session at once, as the host sends it. */
export function createSnapshot(length: number): OpenSessionChanges {
	const entries = Array.from({ length: Math.ceil(length / 10) }, (_, turn) => createTurn(turn))
		.flat()
		.slice(0, length);

	return {
		status: "ready",
		transcript: { length, entries: entries.map((entry, index) => ({ index, entry })), pieces: [] },
		turn: { state: "idle", stopReason: "turnEnded" },
		options: [],
		waiting: [],
		closed: [],
		usage: { usedTokens: 50_000, contextWindow: 200_000 },
	};
}

/** The pieces of an answer of about `length` characters, as a model writes it. */
export function createPieces(length: number): string[] {
	const text = `${ANSWER}\n\n`.repeat(Math.ceil(length / ANSWER.length)).slice(0, length);

	return text.match(/[\s\S]{1,6}/g) ?? [];
}
