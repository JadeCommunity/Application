import type { Step, TranscriptRow } from "../../src/sessions/transcript";
import type { ContentBlock, MessageSender, ToolCall, TranscriptEntry, Unknown } from "jade-client";

import { describe, expect, test } from "nsh/test";

import { agentMessage, personMessage } from "../../src/sessions/messages";
import { choose, createReading, createTranscriptReader, openRun, rowOf } from "../../src/sessions/transcript";

function call(identifier: string, changes: Partial<ToolCall> = {}): TranscriptEntry {
	return {
		type: "toolCall",
		identifier,
		title: identifier,
		category: "read",
		status: "completed",
		content: [],
		locations: [],
		...changes,
	};
}

function change(identifier: string, toolCall?: string): TranscriptEntry {
	return { type: "diff", identifier, toolCall, path: `${identifier}.ts`, newText: "new" };
}

const calls = (count: number) => Array.from({ length: count }, (_, index) => call(`call-${index}`));

/** A row in a few words: a message, or the steps of a run. */
function describeRow(row: TranscriptRow): string {
	if (row.kind === "message")
		return [`${row.isOfPerson ? "person" : "agent"}: ${row.text}`, ...row.images.map(({ image }) => image)].join(" + ");

	if (row.kind === "fromSession") return [row.sender.purpose, row.sender.session, row.note, row.text].join(" | ");

	return row.steps.map(describeStep).join(", ");
}

function describeStep(step: Step): string {
	const paths = step.kind === "thinking" ? [] : step.changes.map(({ path }) => path);

	return [step.kind === "toolCall" ? step.call.identifier : step.kind, ...paths].join(" ");
}

const image = (identifier: string) =>
	({ image: identifier, mediaType: "image/png", length: 68, width: 640, height: 480 }) as const;

/** What only a newer host has, with a text that this version does not know the meaning of. */
const newer = { type: "table" as Unknown, text: "a | b" };

const read = (transcript: TranscriptEntry[]) => createTranscriptReader()(transcript).map(describeRow);

describe("what other sessions wrote", () => {
	const written = (texts: string[], senders: MessageSender[]): TranscriptEntry => ({
		type: "message",
		identifier: "m-1",
		role: "user",
		content: texts.map((text) => ({ type: "text", text })),
		senders,
	});

	test("has a row for each session, without the line of the host in its text", () => {
		const reports = written(
			['Report of the session "Letters".\n\nThere are 7.\n\nAll of them.', 'Report of the session "Lines".\n\n12'],
			[
				{ session: "letters", purpose: "report" },
				{ session: "lines", purpose: "report" },
			],
		);

		expect(read([personMessage("0", "Count"), reports, agentMessage("2", "Done")])).toEqual([
			"person: Count",
			'report | letters | Report of the session "Letters". | There are 7.\n\nAll of them.',
			'report | lines | Report of the session "Lines". | 12',
			"agent: Done",
		]);
	});

	test("has the words without the marks of a quotation, and keeps those that the session wrote itself", () => {
		const quoted = (text: string) =>
			read([written([`The host.\n\n${text}`], [{ session: "letters", purpose: "brief" }])]);

		expect(quoted("> # Title\n>\n> > a quote\n>   code")).toEqual([
			"brief | letters | The host. | # Title\n\n> a quote\n  code",
		]);

		expect(quoted("It wrote nothing.")).toEqual(["brief | letters | The host. | It wrote nothing."]);
		expect(quoted("> one line\nand another")).toEqual(["brief | letters | The host. | > one line\nand another"]);
	});

	test("is a message for a purpose that only a newer host knows, and whole without the line of the host", () => {
		const purpose = "warning" as Unknown;

		expect(read([written(["Look at this."], [{ session: "letters", purpose }])])).toEqual([
			"warning | letters |  | Look at this.",
		]);
	});
});

describe("the rows", () => {
	test("have the images of a message with its text, and in a row of their own without one", () => {
		const parts: TranscriptEntry = {
			type: "message",
			identifier: "m-3",
			role: "user",
			content: [
				{ type: "text", text: "Before" },
				{ type: "image", ...image("c") },
			],
		};

		expect(
			read([
				call("a"),
				personMessage("m-1", "Look", [image("a"), image("b")]),
				call("b"),
				personMessage("m-2", "", [image("a")]),
				call("c"),
				parts,
			]),
		).toEqual(["a", "person: Look + a + b", "b", "person:  + a", "c", "person: Before", "person:  + c"]);
	});

	test("keep what the person wrote, what the agent did and its answer apart", () => {
		const thinking: TranscriptEntry = {
			type: "message",
			identifier: "m-2",
			role: "assistant",
			content: [
				{ type: "thinking", text: "Is it there?" },
				{ type: "text", text: "It is." },
				newer satisfies ContentBlock,
			],
		};

		expect(read([personMessage("m-1", "Look"), call("a"), thinking, call("b")])).toEqual([
			"person: Look",
			"a, thinking",
			"agent: It is.",
			"b",
		]);
	});

	test("have no place for what says nothing", () => {
		expect(read([agentMessage("m-1", " \n"), newer, call("a")])).toEqual(["a"]);
	});

	test("put a change with its tool call, also when others come between them", () => {
		expect(read([call("a"), call("b"), change("one", "b"), change("two", "a"), change("three", "a")])).toEqual([
			"a two.ts three.ts, b one.ts",
		]);
	});

	test("give a change without its tool call a step of its own", () => {
		const transcript = [call("a"), agentMessage("m-1", "Done"), change("one", "a"), change("two")];

		expect(read(transcript)).toEqual(["a", "agent: Done", "change one.ts, change two.ts"]);
	});
});

describe("a transcript that grows", () => {
	const start = [personMessage("m-1", "Go"), call("a"), agentMessage("m-2", "One"), ...calls(4)];

	/** The rows after each of the transcripts, by the same reader. */
	const follow = (...transcripts: TranscriptEntry[][]) => {
		const reader = createTranscriptReader();

		return transcripts.map((transcript) => reader(transcript));
	};

	for (const [name, next] of [
		["a new answer", [...start, agentMessage("m-3", "Two")]],
		["more steps than a run shows", [...start, call("b"), call("c")]],
		["a change of an earlier step", [...start, change("one", "call-1")]],
		["an answer that goes on", start.with(2, agentMessage("m-2", "One more"))],
		["what the host lost", start.slice(0, 3)],
		["another transcript", [agentMessage("m-9", "Else")]],
		["nothing", []],
	] as const)
		test(`has the rows of a new one after ${name}`, () => {
			const [, rows] = follow(start, [...next]);

			expect(rows.map(describeRow)).toEqual(read([...next]));
		});

	test("keeps the steps that did not change in a run that grows", () => {
		const [before, after, changed] = follow(
			start,
			[...start, call("b")],
			[...start, call("b", { status: "failed" }), change("one", "call-1")],
		).map((rows) => {
			const last = rows.at(-1);

			return last?.kind === "steps" ? last.steps : [];
		});

		expect(before.map((step, index) => step === after[index])).toEqual([true, true, true, true]);
		expect(after.map((step, index) => step === changed[index])).toEqual([true, false, true, true, false]);
	});

	test("keeps the rows of what did not change", () => {
		const [before, after] = follow(start, [...start, agentMessage("m-3", "Two")]);

		expect(before.slice(0, 3).every((row, index) => row === after[index])).toBe(true);
	});
});

test("finds the row of a place, or the last one up to its entry", () => {
	const answer = agentMessage("m-2", "Done");
	const thought: ContentBlock = { type: "thinking", text: "Is it done?" };

	const rows = createTranscriptReader()([
		personMessage("m-1", "Go"),
		...calls(8),
		answer.type === "message" ? { ...answer, content: [thought, ...answer.content] } : answer,
		personMessage("m-3", "Go on"),
		{ type: "message", identifier: "m-4", role: "assistant", content: [thought, { type: "text", text: "Again" }] },
	]);

	expect(rows.map(({ entry }) => entry)).toEqual([0, 1, 9, 10, 11, 11]);

	// The thought and the answer of the last message have one entry.
	for (const [index, { key, entry }] of rows.entries()) expect(rowOf(rows, { row: key, entry })).toBe(index);

	expect([0, 4, 9, 20].map((entry) => rowOf(rows, { row: "gone", entry }))).toEqual([0, 1, 2, 5]);
	expect(rowOf([], { row: "gone", entry: 3 })).toBe(0);
});

test("keeps what the person opened until they close it", () => {
	const reading = createReading();

	choose(reading, "a", "whole");
	choose(reading, "b", "whole");
	choose(reading, "a", undefined);
	choose(reading, "c", "closed");
	expect([...reading.chosen()]).toEqual([
		["b", "whole"],
		["c", "closed"],
	]);
});

test("keeps where an open run begins until the person closes it", () => {
	const reading = createReading();

	openRun(reading, "a", "call/3");
	openRun(reading, "b", "call/9");
	openRun(reading, "a", "call/1");
	openRun(reading, "b", undefined);
	expect([...reading.openRuns()]).toEqual([["a", "call/1"]]);
});
