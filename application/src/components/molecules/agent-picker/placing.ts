import type { ModelGroup } from "../../../sessions/model-lines";

import { PICKER_MARGIN } from "../../picker-room";
import { hasHeadings } from "./model-groups";

/** A line of the list, and the padding over and under all of them, in points. */
export const LINE = 28;
export const LIST_PADDING = 4;

/** The search, the slider, the permission mode and the edge of the panel, in points. */
const AROUND_LIST = 162;

/** From the button to the panel, in points. */
export const PANEL_OFFSET = 6;

/** The most lines that show at once. */
const MOST_LINES = 9.5;
const LEAST_LINES = 3;

/** What an agent needs before it can start, in lines. */
const NEED_LINES = 3;

/** How many lines the list has with every heading in sight, and with room for the group that opens next. */
export function countLines(groups: readonly ModelGroup[]): { first: number; most: number } {
	const headings = hasHeadings(groups) ? groups.length : 0;
	const first = groups.reduce((sum, { lines }) => sum + lines.length, headings);
	const folded = groups.map(({ isOpen, count, agent }) =>
		isOpen ? 0 : count + (agent?.state === "installed" || !agent ? 0 : NEED_LINES),
	);

	return { first, most: Math.max(LEAST_LINES, first + Math.max(0, ...folded)) };
}

/**
 * The height of the list in a panel of up to `room` points. It stays while the panel is open, so that a heading keeps its
 * place under the pointer. Where not every line fits, the last one is cut in its middle, so that the person sees that more
 * follow.
 */
export function listHeight(most: number, room = Number.POSITIVE_INFINITY): number {
	const fits = Math.min(MOST_LINES, (room - AROUND_LIST - 2 * LIST_PADDING) / LINE);

	return (most <= fits ? most : Math.floor(fits - 0.5) + 0.5) * LINE + 2 * LIST_PADDING;
}

type Placing = { placement: "top" | "bottom"; offset: number };

type Frame = {
	/** The edges of the button in its window, in points, and the height of that. */
	top: number;
	bottom: number;
	windowHeight: number;
};

/**
 * Where the panel opens. It goes to the side that is asked for when it fits there, or else to the other one, or to the one
 * where every heading is in sight. A low window has no such side, and the panel covers its button there, as a menu of macOS
 * does.
 */
export function choosePlacing(
	wanted: "top" | "bottom",
	{ top, bottom, windowHeight }: Frame,
	{ first, most }: { first: number; most: number },
): Placing {
	const rooms = {
		top: top - PANEL_OFFSET - PICKER_MARGIN,
		bottom: windowHeight - bottom - PANEL_OFFSET - PICKER_MARGIN,
	};

	const other = wanted === "top" ? "bottom" : "top";
	const heightOf = (lines: number) => listHeight(Math.min(lines, MOST_LINES)) + AROUND_LIST;

	const placement =
		[wanted, other].find((side) => rooms[side as keyof typeof rooms] >= heightOf(most)) ??
		[wanted, other].find((side) => rooms[side as keyof typeof rooms] >= heightOf(first));

	if (placement === "top" || placement === "bottom") return { placement, offset: PANEL_OFFSET };

	return { placement: "top", offset: top - (windowHeight - PICKER_MARGIN) };
}
