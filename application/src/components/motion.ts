import type { LayoutAnimationAnimation } from "nsh";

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
