import { PANEL_HEADER_MIDDLE } from "../panel-header/measures";

const BUTTON_SIZE = 28;

/** The width of both buttons, with the gap between them. */
export const HISTORY_BUTTONS_WIDTH = 2 * BUTTON_SIZE + 2;

/** Puts them on the line of the window's buttons and of the header. */
export const HISTORY_BUTTONS_TOP = PANEL_HEADER_MIDDLE - BUTTON_SIZE / 2;

// The gap after the buttons of the window, and the one to the edge where a window in full screen has none.
const GAP = 8;

/**
 * Where the buttons start, from the left edge of the window. `controls` is what the buttons of the window take there. It
 * is where a header at the top of the window starts, so nothing moves as the sidebar goes.
 */
export function historyButtonsStart(controls: number): number {
	return Math.max(controls, GAP) + GAP;
}

/** The room that they take in a title bar at the left edge of the window, which starts after the window's own buttons. */
export function historyButtonsRoom(controls: number): number {
	return historyButtonsStart(controls) + HISTORY_BUTTONS_WIDTH - controls;
}
