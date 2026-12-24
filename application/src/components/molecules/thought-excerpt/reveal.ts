import type { Accessor } from "nsh";

import { cleanup, computed, effect, reduceMotion, signal, untracked } from "nsh";

// better-motion: 0.3 s is its time for something small, and an exit runs shorter than its enter.
const OPENING_SECONDS = 0.3;
const CLOSING_SECONDS = 0.25;

export type Reveal = {
	/** The room of what is revealed, in points. */
	height: Accessor<number>;

	/** Whether it has any room, or gets it now. */
	isThere: Accessor<boolean>;
};

/**
 * Opens and closes the room of something that is `fullHeight` points high. At once for a person who asks for less motion.
 *
 * Each frame is a layout of its own, and not a layout animation of NSH. While the agent works, a step can come at any moment
 * of the motion. A layout animation would draw it at its last place, over what still closes, and a transcript that follows
 * its end would jump there.
 */
export function createReveal(isOpen: Accessor<boolean>, fullHeight: number): Reveal {
	const height = signal(untracked(isOpen) ? fullHeight : 0);

	effect(() => {
		const end = isOpen() ? fullHeight : 0;
		const start = untracked(height);

		if (start === end) return;

		if (untracked(reduceMotion)) return height.set(end);

		const milliseconds = 1000 * (end > start ? OPENING_SECONDS : CLOSING_SECONDS);
		const startedAt = Date.now();

		const move = () => {
			const left = Math.max(0, 1 - (Date.now() - startedAt) / milliseconds);
			height.set(end + (start - end) * left ** 3);

			if (left > 0) frame = requestAnimationFrame(move);
		};

		let frame = requestAnimationFrame(move);
		cleanup(() => cancelAnimationFrame(frame));
	});

	return { height, isThere: computed(() => isOpen() || height() > 0) };
}
