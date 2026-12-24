/** From this many characters on, a paragraph ends with its line, so that no row of the excerpt gets long. */
const LONGEST_PARAGRAPH = 2000;

/** The marks around a block of code, which can have empty lines in it. */
const FENCE = /^\s*(?:```|~~~)/;

/** Gives the paragraphs of a text in Markdown that grows. */
export type ParagraphReader = (text: string) => readonly string[];

/**
 * Reads the paragraphs of a thought while the agent writes it, so that a list can draw those in sight alone. It reads again
 * only from the last paragraph on, so a piece costs the same however long the thought is.
 */
export function createParagraphReader(): ParagraphReader {
	let read = "";
	let paragraphs: readonly string[] = [];

	/** Where the last paragraph starts. */
	let start = 0;

	return (text) => {
		if (!text.startsWith(read)) {
			paragraphs = [];
			start = 0;
		}

		const next = paragraphs.slice(0, -1);

		for (const { from, to } of split(text, start)) {
			next.push(text.slice(from, to).trimEnd());
			start = from;
		}

		read = text;
		paragraphs = next;

		return paragraphs;
	};
}

type Range = { from: number; to: number };

/** The places of the paragraphs of a text after `start`, which is the start of one. */
function split(text: string, start: number): Range[] {
	const ranges: Range[] = [];
	let from = start;
	let place = start;
	let isInFence = false;
	let isAfterEmptyLine = false;

	while (place < text.length) {
		const lineEnd = text.indexOf("\n", place);
		const end = lineEnd === -1 ? text.length : lineEnd + 1;
		const line = text.slice(place, end);
		const isEmpty = line.trim() === "";

		// A line with a space before it goes on with what is above it, such as an item of a list.
		const canStart = !isInFence && !isEmpty && !/^\s/.test(line);

		if (canStart && place > from && (isAfterEmptyLine || place - from > LONGEST_PARAGRAPH)) {
			ranges.push({ from, to: place });
			from = place;
		}

		if (FENCE.test(line)) isInFence = !isInFence;

		isAfterEmptyLine = isEmpty;
		place = end;
	}

	if (from < text.length) ranges.push({ from, to: text.length });

	return ranges;
}
