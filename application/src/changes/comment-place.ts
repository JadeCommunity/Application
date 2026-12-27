import type { CommentWords } from "./comment-message";
import type { PatchLine, PatchSides } from "./patch";

/** Lines of one side, by their place among those that the patch shows, as `DiffView` counts them. */
export type LineRange = { side: "old" | "new"; start: number; end: number };

/** Fewer characters than this, such as a brace, are in many places, so they do not say where a line went. */
const LEAST_KNOWN = 12;

/** What a comment on those lines quotes, with their numbers. There is nothing when the patch does not have them. */
export function quoteLines(
	sides: PatchSides,
	{ side, start, end }: LineRange,
): Pick<CommentWords, "side" | "start" | "end" | "lines"> | undefined {
	const [first, last] = start <= end ? [start, end] : [end, start];
	const lines = sides[side].slice(first, last + 1);
	const [from, to] = [lines.at(0), lines.at(-1)];

	return from && to
		? { side, start: from.number, end: to.number, lines: lines.map(({ sign, text }) => sign + text).join("\n") }
		: undefined;
}

/** Where a comment is now. `gone` are lines that changed, and `hidden` ones that only this patch does not show. */
export type CommentPlace = { kind: "shown"; range: LineRange } | { kind: "gone" } | { kind: "hidden" };

/**
 * Finds the lines of a comment in a patch: at their numbers, or at the one other place that has the same. A line can have
 * another sign than before, such as after a commit.
 */
export function placeComment(
	{ side, start, lines }: Pick<CommentWords, "side" | "start" | "lines">,
	sides: PatchSides,
): CommentPlace {
	const quoted = lines.split("\n");
	const texts = quoted.map((line) => line.slice(1));
	const all = sides[side];
	const isAt = (place: number) => place >= 0 && texts.every((text, offset) => isNext(all, place, offset, text));
	const shown = (place: number): CommentPlace => ({
		kind: "shown",
		range: { side, start: place, end: place + texts.length - 1 },
	});

	const before = all.findIndex(({ number }) => number === start);

	if (isAt(before)) return shown(before);

	if (texts.join("").trim().length >= LEAST_KNOWN) {
		const places = all.flatMap((_, place) => (isAt(place) ? [place] : []));

		if (places.length === 1) return shown(places[0]);
	}

	// A patch shows a line that did not change only beside one that did.
	return before === -1 && quoted.every((line) => line.startsWith(" ")) ? { kind: "hidden" } : { kind: "gone" };
}

function isNext(lines: readonly PatchLine[], place: number, offset: number, text: string): boolean {
	const line = lines.at(place + offset);

	return place + offset < lines.length && line?.text === text && line.number === lines[place].number + offset;
}
