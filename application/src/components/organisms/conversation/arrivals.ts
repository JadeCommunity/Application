import type { WaitingPrompt } from "../../../sessions/queue";
import type { Accessor, Motion } from "nsh";

import { cleanup, createMotion, effect, reduceMotion } from "nsh";

import { REDUCED_FADE_MILLISECONDS } from "../../motion";

// better-motion: 0.4 s is between its springs for a tab and for a drawer, which goes about as far.
const ARRIVING_SECONDS = 0.4;
const FREQUENCY = (2 * Math.PI) / ARRIVING_SECONDS;

/**
 * How far the end of a message is over the queue, in points, with the line of the turn between them. The row of the first
 * prompt ended there before it became the message.
 */
const DISTANCE = 58;

/** How much of a message shows as its fade begins, with less motion. */
const REDUCED_OPACITY = 0.4;

/** How long after a prompt left the queue its message can still be drawn for the first time. */
const DRAWN_MILLISECONDS = 200;

/** The messages that come from the queue into the transcript. */
export type Arrivals = {
	/** The motion of a row of the transcript that was a prompt a moment ago. Any other row has none. */
	enter: (row: string) => Motion | undefined;
};

/** Has the message of a prompt go up from the place of its row, which is gone from the queue in the same frame. */
export function createArrivals(prompts: Accessor<readonly WaitingPrompt[]>): Arrivals {
	let waited = new Set<string>();

	effect(() => {
		const rows = new Set(prompts().map(({ row }) => row));
		const timer = setTimeout(() => (waited = rows), DRAWN_MILLISECONDS);

		cleanup(() => clearTimeout(timer));
	});

	return {
		enter: (row) => {
			// The list can draw a row again as the person scrolls, and that is no arrival.
			if (!waited.delete(row)) return undefined;

			// The row is gone at once, so the message is there from the first frame, only fainter.
			if (reduceMotion())
				return createMotion({
					enter: {
						keyframes: { opacity: [REDUCED_OPACITY, 1] },
						duration: REDUCED_FADE_MILLISECONDS,
						easing: "easeOut",
					},
					ignoreReduceMotion: true,
				});

			return createMotion({
				enter: { keyframes: { translateY: [DISTANCE, 0] } },
				spring: { stiffness: FREQUENCY ** 2, damping: 2 * FREQUENCY, mass: 1 },
			});
		},
	};
}
