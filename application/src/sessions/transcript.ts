import type { FromSession } from "./from-session";
import type { ContentBlock, Diff, ImageContent, ThinkingContent, ToolCall, TranscriptEntry } from "jade-client";
import type { Signal } from "nsh";

import { signal } from "nsh";

import { isWritten } from "./drafts";
import { readFromSession } from "./from-session";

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
	/** The images stand over the text, which is empty in a message that has only images. */
	(
		| { kind: "message"; isOfPerson: boolean; text: string; images: readonly ImageContent[] }
		| ({ kind: "fromSession" } & FromSession)
		/** What the agent did between two messages, in one row, so that screen readers read the steps in their order. */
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

	/** What they chose for steps, by the key of the step, and for runs whose first steps show, by that of the run. */
	chosen: Signal<Chosen>;
};

/**
 * How much of a step shows: its line alone, all that it holds, or the `excerpt` of a thought, which has the height of a few
 * lines and shows by itself while the agent writes it.
 */
export type StepForm = "closed" | "excerpt" | "whole";

/** The forms that the person chose. What is not here has the form that it takes by itself. */
export type Chosen = ReadonlyMap<string, StepForm>;

/** A run of more steps than this shows only its last ones, so that it does not bury the answers around it. */
const LONGEST_RUN = 5;
const LAST_STEPS = 3;

export function createReading(): Reading {
	return { chosen: signal<Chosen>(new Map()) };
}

/** Keeps the form that the person chose for a step or a run. Without one it goes back to that which it takes by itself. */
export function choose({ chosen }: Reading, key: string, form: StepForm | undefined) {
	chosen.update((current) => {
		if (form !== undefined) return new Map(current).set(key, form);

		return new Map([...current].filter(([other]) => other !== key));
	});
}

/** Whether the person opened a step or a run, and did not close it again. */
export function isOpened(chosen: Chosen, key: string): boolean {
	return (chosen.get(key) ?? "closed") !== "closed";
}

/**
 * How many steps of a run are behind a press. One that the person opened stays in sight, with those after it, so that what
 * they read does not go away as the run grows.
 */
export function countEarlier(steps: readonly Step[], chosen: Chosen): number {
	if (steps.length <= LONGEST_RUN) return 0;

	const earlier = steps.length - LAST_STEPS;
	const firstOpened = steps.findIndex((step) => isOpened(chosen, step.key));

	if (firstOpened === -1 || firstOpened >= earlier) return earlier;

	// A line for one or two steps would take as much room as they do.
	return firstOpened < LAST_STEPS ? 0 : firstOpened;
}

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

		for (const row of readRows(transcript, start)) next.push(row);

		rows = next;
		last = transcript;

		return rows;
	};
}

/** The key of the row that shows the text at `place` of a message, or the images after its last text. */
export function messageKey(message: string, place: number | "images"): string {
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

	/** The tool calls that others of the run ran in. */
	const parents = new Set<string>();

	const addStep = (step: Step, entry: number) => {
		if (steps.length === 0) firstStep = entry;

		steps.push(step);
	};

	const endRun = () => {
		// A step that loses its line still names the run, so that the row stays the same one.
		if (steps.length > 0)
			rows.push({
				kind: "steps",
				key: `steps/${steps[0].key}`,
				entry: firstStep,
				steps: steps.filter((step) => !isBehindOthers(step, parents)),
			});

		steps = [];
		parents.clear();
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

		if (entry.type === "toolCall") {
			if (entry.parent) parents.add(entry.parent);

			addStep({ kind: "toolCall", key: `call/${entry.identifier}`, call: entry, changes: [] }, index);
		}

		if (entry.type === "diff") addChange(entry, index);

		if (entry.type !== "message") continue;

		const isOfPerson = entry.role === "user";
		let images: ImageContent[] = [];

		for (const [position, block] of entry.content.entries()) {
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
					: { kind: "message", key, entry: index, isOfPerson, text, images },
			);

			images = [];
		}

		// The images before a text are in its row, and the last ones have a row of their own.
		if (images.length > 0) {
			const key = messageKey(entry.identifier, "images");

			endRun();
			rows.push({ kind: "message", key, entry: index, isOfPerson, text: "", images });
		}
	}

	endRun();

	return rows;
}

/**
 * Whether a step has no line, because those that it ran say all of it (D-0152). A call that failed has one, and so does one
 * that changed a file itself or ran nothing.
 */
function isBehindOthers(step: Step, parents: ReadonlySet<string>): boolean {
	if (step.kind !== "toolCall" || step.changes.length > 0) return false;

	const { category, status, identifier } = step.call;

	return category === "runTools" && status !== "failed" && parents.has(identifier);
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
