// The heights that the classes give to the parts of the list, in points: the padding at both ends, the text over the
// items, an item with a line under its name, and the item without one.
const PADDING = 4;
const STATUS = 28;
const PROJECT = 44;
const NEW_PROJECT = 32;

/** The tallest list. A longer one scrolls. */
const LARGEST = 360;

/** What the popup takes besides its list: the search with its line, and the border. */
const AROUND = 38;

/**
 * The height of the list in a popup of up to `room` points. When not every item fits, the list ends in the middle of one,
 * so that the person sees that more follow. NSH can fade the end of a scroll view, but not that of a Command.
 */
export function listHeight(projects: number, hasStatus: boolean, room = LARGEST): number {
	const most = Math.min(LARGEST, room - AROUND);
	const top = PADDING + (hasStatus ? STATUS : 0);
	const whole = top + projects * PROJECT + NEW_PROJECT + PADDING;

	if (whole <= most) return whole;

	const seen = Math.floor((most - top) / PROJECT - 0.5);

	return top + (Math.max(0, seen) + 0.5) * PROJECT;
}
