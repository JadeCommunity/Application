import type { CommandItem } from "nsh/base";

// The heights that the classes give to the parts of the list, in points: the padding over it, a heading and a row.
const PADDING = 8;
const HEADING = 28;
const ROW = 36;

const LARGEST = 360;

// What the dialog takes from the height of the window besides the list: its margins, its border, the search and the space
// under the rows.
const AROUND = 80 + 24 + 2 + 48 + 8;

/**
 * The height of the list. When not every row fits, the list ends in the middle of one, so that the person sees that more
 * follow. NSH can fade the end of a scroll view, but not that of a Command.
 */
export function listHeight(items: readonly CommandItem[], windowHeight: number): number {
	const room = Math.min(LARGEST, windowHeight - AROUND);
	let bottom = PADDING;
	let middle = room;

	for (const [index, item] of items.entries()) {
		if (item.group !== items[index - 1]?.group) bottom += HEADING;

		if (bottom + ROW / 2 <= room) middle = bottom + ROW / 2;

		bottom += ROW;
	}

	return bottom <= room ? bottom : middle;
}
