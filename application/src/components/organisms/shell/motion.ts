import type { LayoutAnimationAnimation } from "nsh";

import { reduceMotion } from "nsh";

// better-motion: a drawer moves on a spring of 0.45 s with no bounce, and an exit runs shorter than its enter, here at
// the short end of a panel's 350 to 450 ms.
export const SIDEBAR_OPENING_SECONDS = 0.45;
export const SIDEBAR_CLOSING_SECONDS = 0.35;

// better-motion: with less motion, an opacity fade takes the place of the movement, over the 150 ms of its recipe.
export const REDUCED_FADE_MILLISECONDS = 150;

/**
 * A spring that comes to rest in about `seconds` without overshooting: SwiftUI's `Spring(duration:bounce:)` with no
 * bounce, the form better-motion gives its springs in.
 */
export function spring(seconds: number): LayoutAnimationAnimation {
	const frequency = (2 * Math.PI) / seconds;

	return { type: "spring", stiffness: frequency ** 2, damping: 2 * frequency, mass: 1 };
}

/**
 * How long what comes or goes with the sidebar fades: as long as the sidebar moves, so that neither ends first, or the
 * fade that replaces the movement when the person asks for less motion.
 */
export function sidebarFadeMilliseconds(opening: boolean): number {
	if (reduceMotion()) return REDUCED_FADE_MILLISECONDS;

	return (opening ? SIDEBAR_OPENING_SECONDS : SIDEBAR_CLOSING_SECONDS) * 1000;
}
