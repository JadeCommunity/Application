import { windowSize } from "nsh";

/** The part of the window that a box takes at most. In the smallest one it then fits between the header and the composer. */
const BOX_PART = 0.55;

/** The most height of a box that scrolls by itself, in points: `most`, and less in a low window. */
export function boxHeight(most: number): number {
	return Math.min(most, BOX_PART * windowSize().height);
}
