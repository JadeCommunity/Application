import type { LayoutAnimationAnimation } from "nsh";

import { reduceMotion } from "nsh";

// better-motion: a panel enters in 350 to 450 ms, here at the short end because the person moves it often, and an exit
// runs shorter than its enter.
export const OPENING_SECONDS = 0.35;
export const CLOSING_SECONDS = 0.25;

// better-motion: with less motion, an opacity fade takes the place of the movement, over the 150 ms of its recipe.
const REDUCED_FADE_MILLISECONDS = 150;

/**
 * A spring that comes to rest in about `seconds` without overshooting: SwiftUI's `Spring(duration:bounce:)` with no
 * bounce, the form better-motion gives its springs in.
 */
export function spring(seconds: number): LayoutAnimationAnimation {
	const frequency = (2 * Math.PI) / seconds;

	return { type: "spring", stiffness: frequency ** 2, damping: 2 * frequency, mass: 1 };
}

/**
 * How long what comes or goes with a side fades: as long as the side moves, so that neither ends first, or the
 * fade that replaces the movement when the person asks for less motion.
 */
export function fadeMilliseconds(opening: boolean): number {
	if (reduceMotion()) return REDUCED_FADE_MILLISECONDS;

	return (opening ? OPENING_SECONDS : CLOSING_SECONDS) * 1000;
}
