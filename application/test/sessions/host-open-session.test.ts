import type { Ask, ConfigurationOption, OpenSessionChanges, TranscriptEntry } from "jade-client";

import { describe, expect, test } from "nsh/test";

import { applySessionChanges, optionOf, UNOPENED_SESSION } from "../../src/sessions/host-open-session";

const NOTHING: OpenSessionChanges = { status: "ready", closed: [] };

const message = (identifier: string, text: string): TranscriptEntry => ({
	type: "message",
	identifier,
	role: "assistant",
	content: [{ type: "text", text }],
});

const entries = [message("m-1", "Hello"), message("m-2", "I am "), message("m-3", "Done")];

const OPEN = applySessionChanges(UNOPENED_SESSION, {
	status: "ready",
	transcript: { length: 3, entries: entries.map((entry, index) => ({ index, entry })), pieces: [] },
	turn: { state: "running", startedAt: 1 },
	options: [],
	waiting: [],
	closed: [],
});

test("the queue stays as it is until it changes", () => {
	const queue = { prompts: [{ message: "m-4", content: [] }], paused: "hostStopped" as const };
	const waiting = applySessionChanges(OPEN, { ...NOTHING, queue });

	expect([OPEN.queue, waiting.queue]).toEqual([{ prompts: [] }, queue]);
	expect(applySessionChanges(waiting, NOTHING).queue).toBe(queue);
});

describe("the transcript", () => {
	test("is there after the first changes", () => {
		expect(UNOPENED_SESSION.transcript).toEqual([]);
		expect(OPEN.transcript).toEqual(entries);
		expect(OPEN.turn).toEqual({ state: "running", startedAt: 1 });
	});

	test("goes on with a piece, and keeps every other entry as it was", () => {
		const { transcript } = applySessionChanges(OPEN, {
			...NOTHING,
			transcript: {
				length: 3,
				entries: [],
				pieces: [{ index: 1, block: 0, content: { type: "text", text: "on it." } }],
			},
		});

		expect(transcript[1]).toEqual(message("m-2", "I am on it."));
		expect(transcript[0]).toBe(OPEN.transcript[0]);
		expect(transcript[2]).toBe(OPEN.transcript[2]);

		// The one before stays as it was, because a signal compares the two.
		expect(OPEN.transcript[1]).toEqual(message("m-2", "I am "));
	});

	test("takes the pieces of one message in order, and starts a block with one of another kind", () => {
		const { transcript } = applySessionChanges(OPEN, {
			...NOTHING,
			transcript: {
				length: 3,
				entries: [],
				pieces: [
					{ index: 1, block: 0, content: { type: "text", text: "on it." } },
					{ index: 1, block: 1, content: { type: "thinking", text: "Is that so?" } },
				],
			},
		});

		expect(transcript[1]).toMatchObject({
			content: [
				{ type: "text", text: "I am on it." },
				{ type: "thinking", text: "Is that so?" },
			],
		});
	});

	test("takes new entries at its end, and other ones in their place", () => {
		const { transcript } = applySessionChanges(OPEN, {
			...NOTHING,
			transcript: {
				length: 4,
				entries: [
					{ index: 0, entry: message("m-1", "Hi") },
					{ index: 3, entry: message("m-4", "More") },
				],
				pieces: [],
			},
		});

		expect(transcript).toEqual([message("m-1", "Hi"), entries[1], entries[2], message("m-4", "More")]);
	});

	test("loses the entries that the host lost", () => {
		const { transcript } = applySessionChanges(OPEN, {
			...NOTHING,
			transcript: { length: 1, entries: [], pieces: [] },
		});

		expect(transcript).toEqual([entries[0]]);
	});

	test("stays while the host is away, and says why it stopped", () => {
		const loading = applySessionChanges(OPEN, { status: "loading", closed: [] });
		expect(loading).toEqual({ ...OPEN, status: "loading" });
		expect(loading.transcript).toBe(OPEN.transcript);

		const failed = applySessionChanges(OPEN, { status: "failed", failure: { reason: "sessionNotFound" }, closed: [] });
		expect(failed.failure).toEqual({ reason: "sessionNotFound" });
		expect(applySessionChanges(failed, NOTHING).failure).toBeUndefined();
	});
});

test("keeps what stopped waiting, and only what waits now", () => {
	const ask: Ask = { kind: "permission", identifier: "a-1", title: "Run it", status: "pending", options: [] };
	const closed: Ask = { ...ask, status: "answered", answeredBy: { name: "Phone" } };

	const waiting = applySessionChanges(OPEN, { ...NOTHING, waiting: [ask] });
	expect(waiting.waiting).toEqual([ask]);
	expect(applySessionChanges(waiting, NOTHING).waiting).toEqual([ask]);

	const answered = applySessionChanges(waiting, { ...NOTHING, waiting: [], closed: [closed] });
	expect([answered.waiting, answered.closed]).toEqual([[], [closed]]);
	expect(applySessionChanges(answered, NOTHING).closed).toEqual([closed]);
});

test("takes the usage whole, and keeps it until the agent says another", () => {
	const usage = { usedTokens: 1200, contextWindow: 200_000, cost: { amount: 0.01, currency: "USD" } };
	expect(OPEN.usage).toEqual({});

	const used = applySessionChanges(OPEN, { ...NOTHING, usage });
	expect(applySessionChanges(used, NOTHING).usage).toEqual(usage);
	expect(applySessionChanges(used, { ...NOTHING, usage: { usedTokens: 5 } }).usage).toEqual({ usedTokens: 5 });
});

test("finds the option about the model, and none that the agent does not have", () => {
	const model = { type: "select" as const, currentValue: "small", choices: [] };
	const isFast = { type: "boolean" as const, currentValue: true };

	const options: ConfigurationOption[] = [
		{ identifier: "model", category: "model", name: "Model", control: model },
		{ identifier: "fast", category: "mode", name: "Fast", control: isFast },
	];

	const session = applySessionChanges(OPEN, { ...NOTHING, options });

	expect(optionOf(session, "model")).toEqual({ ...model, identifier: "model" });
	expect(optionOf(session, "thinkingLevel")).toBeUndefined();

	// It is on or off, which no control here can change.
	expect(optionOf(session, "mode")).toBeUndefined();
});
