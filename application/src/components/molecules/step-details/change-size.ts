import type { Diff } from "jade-client";

/** How many columns a tab goes to the next multiple of, as `DiffView` draws it. */
const TAB = 4;

/** The characters that take two columns, as those of Chinese, Japanese and Korean do. */
const WIDE = /[\u1100-\u115F\u2E80-\uA4CF\uAC00-\uD7A3\uF900-\uFAFF\uFE30-\uFE6F\uFF00-\uFF60\uFFE0-\uFFE6]/;

/**
 * What `DiffView` draws beside its characters, in points: the space around its numbers and its text, the bar at its edge,
 * and the point that it adds to each of the two numbers.
 */
const AROUND = 5 * 8 + 3 + 2;

/** How much there is of a change. */
export type ChangeSize = {
	/** Its line breaks, before and after. */
	lines: number;

	/** All of its characters, and those of its longest line. */
	characters: number;
	longest: number;

	/** The columns of its widest line, and those of the greatest number of a line. */
	columns: number;
	numberColumns: number;
};

export function measureChange({ oldText, newText }: Pick<Diff, "oldText" | "newText">): ChangeSize {
	const [before, after] = [(oldText ?? "").split("\n"), newText.split("\n")];
	let longest = "";

	for (const line of [...before, ...after]) if (line.length > longest.length) longest = line;

	return {
		lines: before.length + after.length - 2,
		characters: (oldText?.length ?? 0) + newText.length,
		longest: longest.length,
		columns: countColumns(longest),
		numberColumns: Math.max(2, String(Math.max(before.length, after.length)).length),
	};
}

/** How many columns a line takes. */
export function countColumns(line: string): number {
	let columns = 0;

	for (const character of line) columns += widthOf(character, columns);

	return columns;
}

/** How many columns a character takes that stands after `columns` others. */
function widthOf(character: string, columns: number): number {
	if (character === "\t") return TAB - (columns % TAB);

	return WIDE.test(character) ? 2 : 1;
}

/** How wide `DiffView` draws a change that does not wrap, when a character is `character` points wide. */
export function changeWidth(
	{ columns, numberColumns }: Pick<ChangeSize, "columns" | "numberColumns">,
	character: number,
): number {
	// The numbers before and after, the sign with a space, and two columns that it keeps free at the end.
	return Math.ceil((columns + 2 * numberColumns + 4) * character) + AROUND;
}
