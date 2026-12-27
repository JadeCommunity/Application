import type { SentComment } from "../changes/comment-message";
import type { FromSession } from "./from-session";
import type { Mention } from "./mentions";
import type { ContentBlock, Diff, ImageContent, ThinkingContent, ToolCall, TranscriptEntry } from "jade-client";
import type { Signal } from "nsh";

import { signal } from "nsh";

import { splitComments } from "../changes/comment-message";
import { isWritten } from "./drafts";
import { readFromSession } from "./from-session";
import { fromPrompt } from "./mentions";

/** Something that the agent did on the way to its answer. */
export type Step = { key: string } &
	/** `milliseconds` is how long the agent thought, when the host knows it. */
	(
		| { kind: "thinking"; text: string; milliseconds?: number }
		| { kind: "toolCall"; call: ToolCall; changes: readonly Diff[] }
		/** A change of a file whose tool call the agent did not name. */
		| { kind: "change"; changes: readonly Diff[] }
	);

/** A row of the transcript. */
export type TranscriptRow = {
	key: string;

	/** The place of its entry in the transcript, or that of the first one of several. */
	entry: number;
} &
	/** The images stand over the text and the comments under it. The text is empty in a message that has only those. */
	(
		| {
				kind: "message";
				isOfPerson: boolean;
				text: string;

				/** The files that the text names. */
				mentions: readonly Mention[];
				images: readonly ImageContent[];
				comments: readonly SentComment[];
		  }
		| ({ kind: "fromSession" } & FromSession)
		/**
		 * What the agent did between two messages, in one row, so that screen readers read the steps in their order. A step that
		 * did not change is the same object as in the last reading.
		 */
		| { kind: "steps"; steps: readonly Step[] }
	);

/** Where the person reads in a transcript: the row at the top, and how many points of it are above the edge. */
export type ReadingPlace = {
	/** The key of the row, because a message can have several, and its entry for when that row is gone. */
	row: string;
	entry: number;
	offset: number;
};

/** What the person did to a transcript, which it keeps while another session is open. */
export type Reading = {
	/** Where they left it. Without a place they were at its end. */
	place?: ReadingPlace;

	/** What they chose for steps, by the key of the step. */
	chosen: Signal<Chosen>;

	/** The runs that they opened, each with the key of the first step that shows. */
	openRuns: Signal<OpenRuns>;
};

/**
 * How much of a step shows: its line alone, all that it holds, or the `excerpt` of a thought, which has the height of a few
 * lines and shows by itself while the agent writes it.
 */
export type StepForm = "closed" | "excerpt" | "whole";

/** The forms that the person chose. What is not here has the form that it takes by itself. */
export type Chosen = ReadonlyMap<string, StepForm>;

export type OpenRuns = ReadonlyMap<string, string>;

export function createReading(): Reading {
	return { chosen: signal<Chosen>(new Map()), openRuns: signal<OpenRuns>(new Map()) };
}

/** Keeps the form that the person chose for a step. Without one it goes back to that which it takes by itself. */
export function choose({ chosen }: Reading, key: string, form: StepForm | undefined) {
	chosen.update((current) => withEntry(current, key, form));
}

/** Whether the person opened something, and did not close it again. */
export function isOpened(chosen: Chosen, key: string): boolean {
	return (chosen.get(key) ?? "closed") !== "closed";
}

/** Opens a run from the step `first` on, or closes it. */
export function openRun({ openRuns }: Reading, run: string, first: string | undefined) {
	openRuns.update((current) => withEntry(current, run, first));
}

function withEntry<Value>(map: ReadonlyMap<string, Value>, key: string, value: Value | undefined) {
	if (value !== undefined) return new Map(map).set(key, value);

	return new Map([...map].filter(([other]) => other !== key));
}

const NO_COMMENTS: readonly SentComment[] = [];
const NO_MENTIONS: readonly Mention[] = [];

/** Gives the rows of a transcript. What did not change since the last call costs next to nothing. */
export type TranscriptReader = (transcript: readonly TranscriptEntry[]) => readonly TranscriptRow[];

export function createTranscriptReader(): TranscriptReader {
	let last: readonly TranscriptEntry[] = [];
	let rows: readonly TranscriptRow[] = [];

	return (transcript) => {
		let start = firstDifference(last, transcript);

		// An entry can change any step of its run, and nothing before the message above that.
		while (start > 0 && !endsRun(transcript[start - 1])) start -= 1;

		// A copy of the first ones, which QuickJS makes faster than `slice` does.
		const next = rows.toSpliced(rows.findLastIndex((row) => row.entry < start) + 1);

		for (const row of readRows(transcript, start)) next.push(keepSteps(row, rows.at(next.length)));

		rows = next;
		last = transcript;

		return rows;
	};
}

/** Takes from the last reading of a run the steps that did not change, so that a piece of a thought draws its line alone. */
function keepSteps(row: TranscriptRow, previous: TranscriptRow | undefined): TranscriptRow {
	if (row.kind !== "steps" || previous?.kind !== "steps") return row;

	const held = new Map(previous.steps.map((step) => [step.key, step]));

	return {
		...row,
		steps: row.steps.map((step) => {
			const last = held.get(step.key);

			return last && isSameStep(last, step) ? last : step;
		}),
	};
}

function isSameStep(one: Step, other: Step): boolean {
	if (one.kind === "thinking")
		return other.kind === "thinking" && one.text === other.text && one.milliseconds === other.milliseconds;

	if (one.kind === "toolCall" && (other.kind !== "toolCall" || one.call !== other.call)) return false;

	return (
		other.kind !== "thinking" &&
		one.changes.length === other.changes.length &&
		one.changes.every((change, index) => change === other.changes[index])
	);
}

/** The key of the row that shows the text at `place` of a message, or what a message without a text has. */
export function messageKey(message: string, place: number | "rest"): string {
	return `message/${message}/${place}`;
}

function firstDifference(previous: readonly TranscriptEntry[], next: readonly TranscriptEntry[]): number {
	const length = Math.min(previous.length, next.length);
	let index = 0;

	while (index < length && previous[index] === next[index]) index += 1;

	return index;
}

/** Whether what comes after an entry is another run: it ends with a text or an image for the person. */
function endsRun(entry: TranscriptEntry): boolean {
	if (entry.type !== "message") return false;

	const last = entry.content.at(-1);

	return last?.type === "image" || (last?.type === "text" && isWritten(last.text));
}

/** The text of a block. An image has none, and neither has a block that only a newer host knows. */
export function textOf(block: ContentBlock): string {
	return block.type === "text" || block.type === "thinking" ? block.text : "";
}

/** How long a thought took so far. A thought from a host of before has no times. */
function durationOf({ startedAt, endedAt }: ThinkingContent): number | undefined {
	return startedAt === undefined || endedAt === undefined ? undefined : Math.max(0, endedAt - startedAt);
}

function readRows(transcript: readonly TranscriptEntry[], start: number): TranscriptRow[] {
	const rows: TranscriptRow[] = [];
	let steps: Step[] = [];
	let firstStep = start;

	const addStep = (step: Step, entry: number) => {
		if (steps.length === 0) firstStep = entry;

		steps.push(step);
	};

	const endRun = () => {
		if (steps.length > 0) rows.push({ kind: "steps", key: `steps/${steps[0].key}`, entry: firstStep, steps });

		steps = [];
	};

	const addChange = (change: Diff, entry: number) => {
		const index = steps.findIndex((step) => step.kind === "toolCall" && step.call.identifier === change.toolCall);
		const step = steps.at(index);

		if (index === -1 || step?.kind !== "toolCall")
			return addStep({ kind: "change", key: `change/${change.identifier}`, changes: [change] }, entry);

		steps[index] = { ...step, changes: [...step.changes, change] };
	};

	for (let index = start; index < transcript.length; index += 1) {
		const entry = transcript[index];

		if (entry.type === "toolCall")
			addStep({ kind: "toolCall", key: `call/${entry.identifier}`, call: entry, changes: [] }, index);

		if (entry.type === "diff") addChange(entry, index);

		if (entry.type !== "message") continue;

		const isOfPerson = entry.role === "user";
		const { own, comments } = isOfPerson ? splitComments(entry.content) : { own: entry.content, comments: NO_COMMENTS };
		const last = comments.length > 0 ? own.findLastIndex((block) => isWritten(textOf(block))) : -1;
		let images: ImageContent[] = [];

		for (const [position, block] of own.entries()) {
			const key = messageKey(entry.identifier, position);
			const text = textOf(block);

			if (block.type === "image") images.push(block);

			if (!isWritten(text)) continue;

			if (block.type === "thinking") {
				addStep({ kind: "thinking", key, text, milliseconds: durationOf(block) }, index);

				continue;
			}

			const sender = entry.senders?.[position];

			endRun();
			rows.push(
				sender
					? { kind: "fromSession", key, entry: index, ...readFromSession(sender, text) }
					: {
							kind: "message",
							key,
							entry: index,
							isOfPerson,
							...(isOfPerson && block.type === "text"
								? fromPrompt(text, block.mentions)
								: { text, mentions: NO_MENTIONS }),
							images,
							comments: position === last ? comments : NO_COMMENTS,
						},
			);

			images = [];
		}

		const rest = last === -1 ? comments : NO_COMMENTS;

		// The images before a text are in its row, and the last ones have a row of their own.
		if (images.length > 0 || rest.length > 0) {
			const key = messageKey(entry.identifier, "rest");

			endRun();
			rows.push({
				kind: "message",
				key,
				entry: index,
				isOfPerson,
				text: "",
				mentions: NO_MENTIONS,
				images,
				comments: rest,
			});
		}
	}

	endRun();

	return rows;
}

/** The index of the row of a place, or of the last one up to its entry. */
export function rowOf(rows: readonly TranscriptRow[], { row, entry }: Omit<ReadingPlace, "offset">): number {
	const index = rows.findIndex(({ key }) => key === row);

	return index === -1
		? Math.max(
				0,
				rows.findLastIndex((other) => other.entry <= entry),
			)
		: index;
}
