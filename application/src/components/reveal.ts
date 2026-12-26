import type { Accessor } from "nsh";

import { cleanup, computed, effect, linkedSignal, reduceMotion, untracked } from "nsh";

// better-motion: 0.3 s is its time for something small, and an exit runs shorter than its enter.
export const OPENING_SECONDS = 0.3;
export const CLOSING_SECONDS = 0.25;

export type Reveal = {
	/** The room of what is revealed, in points. */
	height: Accessor<number>;

	/** Whether it has any room, or gets it now. */
	isThere: Accessor<boolean>;
};

/**
 * Opens and closes the room of something that is `fullHeight` points high. With 1, `height` is the part of the room that is
 * open, for something whose height changes meanwhile. At once for a person who asks for less motion.
 *
 * Each frame is a layout of its own, and not a layout animation of NSH. While the agent works, a step can come at any moment
 * of the motion. A layout animation would draw it at its last place, over what still closes, and a transcript that follows
 * its end would jump there.
 */
export function createReveal(isOpen: Accessor<boolean>, fullHeight: number): Reveal {
	// A value of its own, because what `isOpen` reads can change with each piece of a thought, and the motion would begin again.
	const target = computed(() => (isOpen() ? fullHeight : 0));

	/** Where the motion is. A change begins there. */
	let last = untracked(target);

	const height = linkedSignal(() => {
		const end = target();

		return reduceMotion() ? end : last;
	});

	effect(() => {
		const end = target();

		if (reduceMotion()) last = end;

		const start = last;

		if (start === end) return;

		const milliseconds = 1000 * (end > start ? OPENING_SECONDS : CLOSING_SECONDS);
		const startedAt = Date.now();

		const move = () => {
			const left = Math.max(0, 1 - (Date.now() - startedAt) / milliseconds);
			last = end + (start - end) * left ** 3;
			height.set(last);

			if (left > 0) frame = requestAnimationFrame(move);
		};

		let frame = requestAnimationFrame(move);
		cleanup(() => cancelAnimationFrame(frame));
	});

	return { height, isThere: computed(() => isOpen() || height() > 0) };
}
