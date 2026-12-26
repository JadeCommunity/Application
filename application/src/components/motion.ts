import type { LayoutAnimationAnimation } from "nsh";

import { LayoutAnimation, reduceMotion } from "nsh";

// better-motion: with less motion, an opacity fade takes the place of the movement, over the 150 ms of its recipe.
export const REDUCED_FADE_MILLISECONDS = 150;

const REDUCED_FADE: LayoutAnimationAnimation = { type: "easeOut", property: "opacity" };

/**
 * When the person asks for less motion, fades in what the change of this turn adds to the window, and fades out what it
 * takes away. What only changes its place does not move.
 */
export function fadeWithLessMotion() {
	if (!reduceMotion()) return;

	LayoutAnimation.configureNext({
		duration: REDUCED_FADE_MILLISECONDS,
		create: REDUCED_FADE,
		delete: REDUCED_FADE,
	});
}

/**
 * A spring that comes to rest in about `seconds` without overshooting: SwiftUI's `Spring(duration:bounce:)` with no
 * bounce, the form better-motion gives its springs in.
 */
export function spring(seconds: number): LayoutAnimationAnimation {
	const frequency = (2 * Math.PI) / seconds;

	return { type: "spring", stiffness: frequency ** 2, damping: 2 * frequency, mass: 1 };
}

/** What goes with the keyboard of a phone. NSH takes its curve and its start from the system, and only the end from here. */
export const KEYBOARD_MOVE: LayoutAnimationAnimation = { type: "keyboard", duration: 250 };
