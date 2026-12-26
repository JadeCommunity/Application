import type { ViewStyle } from "nsh";

import { createAnimatedValue, platform, reduceMotion, signal, token } from "nsh";

import { spring } from "../../motion";

/** What a composer is made of. */
export type Surface = "card" | "glass" | "frosted";

/** How the composer of a session that has just started comes from the place of the one of the new session. */
export type ComposerArrival = {
	/** The fill, from the card of the new session to that of the surface which the composer has now. */
	fill: (surface: Surface) => ViewStyle | undefined;

	/** The layout gave the composer a place, its first or another one. */
	place: () => void;
};

// better-motion: 0.45 s is its spring for a drawer, which is as large and goes about as far.
const MOVING_SECONDS = 0.45;

/** How the frame of a composer goes from the place of another. */
export const COMPOSER_MOVE = spring(MOVING_SECONDS);

/** The opacity of the fill in the classes of each surface, as the last two digits of a color. */
export const FILL_OPACITIES: Readonly<Record<Surface, string>> = { card: "ff", glass: "80", frosted: "cc" };

/** That of the glass of a phone, which has to hide more. classes.ts says why. */
const PHONE_GLASS_OPACITY = "cc";

/**
 * NSH moves a composer and what is in it from the place of another through its `sharedElement`, and gives it its fill at
 * once. This moves the fill beside it on the same spring.
 */
export function createComposerArrival(): ComposerArrival {
	const moves = signal(!reduceMotion());
	const progress = createAnimatedValue(moves() ? 0 : 1);
	let isPlaced = false;

	// At rest the classes give the fill, so that it follows the theme.
	if (moves()) void progress.spring(1, COMPOSER_MOVE).then(() => moves.set(false));

	return {
		fill: (surface) => {
			if (!moves()) return undefined;

			const card = token("card");
			const opacity = surface === "glass" && !platform.desktop ? PHONE_GLASS_OPACITY : FILL_OPACITIES[surface];
			const end = card.slice(0, 7) + opacity;

			return { backgroundColor: progress.interpolate({ inputRange: [0, 1], outputRange: [card, end] }) };
		},

		place: () => {
			// Another place in the middle of the motion, as in a window of a new size, takes the frame there at once.
			if (isPlaced) progress.set(1);

			isPlaced = true;
		},
	};
}
