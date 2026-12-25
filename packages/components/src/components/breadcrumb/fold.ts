/** What of a path shows. The parts between both ends are hidden, and never the last one, where the person is. */
export type FoldedPath<Part> = {
	/** The first part, when it shows apart from the last ones. */
	start: readonly Part[];

	hidden: readonly Part[];

	/** The last parts, with at least the one where the person is. */
	end: readonly Part[];
};

// All of these are in points, for a text of the usual size.

/** A longer title can be cut to this, which still holds its first word or two. */
export const LEAST_WIDTH = 96;

/** The place where the person is keeps more of its title. */
const LEAST_CURRENT_WIDTH = 120;

/** About as much as a letter of the interface takes. */
const LETTER_WIDTH = 7;

/** The longest title that shows whole. */
const SHORT_TITLE_LENGTH = 14;

/** A slash with the gaps around it. */
const SEPARATOR_WIDTH = 21;

/** The button that lists the hidden parts, without what it shares with the gaps. */
const BUTTON_WIDTH = 16;

export function isShortTitle(title: string): boolean {
	return title.length <= SHORT_TITLE_LENGTH;
}

/**
 * Folds a path in its middle until what is left can be read in `width` points, with texts `scale` times as large. The
 * first part stays as long as it can, because it says what all of this belongs to, and then those nearest to the last.
 */
export function foldPath<Part extends { title: string }>(
	parts: readonly Part[],
	width: number,
	scale: number,
): FoldedPath<Part> {
	const before = parts.slice(0, -1);
	const end = parts.slice(-1);

	const takes = ({ title }: Part) =>
		(isShortTitle(title) ? title.length * LETTER_WIDTH : LEAST_WIDTH) * scale + SEPARATOR_WIDTH;

	const current = Math.min(LEAST_CURRENT_WIDTH, (end.at(0)?.title.length ?? 0) * LETTER_WIDTH) * scale;
	const all = before.reduce((sum, part) => sum + takes(part), current);

	if (before.length === 0 || all <= width) return { start: [], hidden: [], end: parts };

	const [first, ...middle] = before;
	let room = width - current - BUTTON_WIDTH - SEPARATOR_WIDTH - takes(first);

	if (room < 0) return { start: [], hidden: before, end };

	let kept = 0;

	for (const part of middle.toReversed()) {
		room -= takes(part);

		if (room < 0) break;

		kept += 1;
	}

	const lastHidden = middle.length - kept;

	return { start: [first], hidden: middle.slice(0, lastHidden), end: [...middle.slice(lastHidden), ...end] };
}
