import type { ViewStyle } from "nsh";

import { createAnimatedValue, fontScale, reduceMotion, signal, token } from "nsh";

import { spring } from "../../motion";

/** What a composer is made of. */
export type Surface = "card" | "glass" | "frosted";

/** How the composer of a session that has just started comes from the place of the one of the new session. */
export type ComposerArrival = {
	/** What stands at the bottom of the composer. */
	controls: () => ViewStyle | undefined;

	/** The fill, from the card of the new session to that of the surface which the composer has now. */
	fill: (surface: Surface) => ViewStyle | undefined;

	/** The layout gave the composer a place, its first or another one. */
	place: () => void;
};

// better-motion: 0.45 s is its spring for a drawer, which is as large and goes about as far.
const MOVING_SECONDS = 0.45;

/** How the frame of a composer goes from the place of another. */
export const COMPOSER_MOVE = spring(MOVING_SECONDS);

/** The height of a composer without a text, in points. Its one line follows the text size of the person. */
function emptyComposerHeight(): number {
	return 66 + 20 * fontScale();
}

/** The opacity of the fill in the classes of each surface, as the last two digits of a color. */
export const FILL_OPACITIES: Readonly<Record<Surface, string>> = { card: "ff", glass: "80", frosted: "cc" };

/**
 * NSH moves the frame of a composer from the place of another through its `sharedElement`, and lays out what is in it
 * for the end at once. This moves the rest beside it on the same spring. The new session had a composer of `height`
 * points, and the new one is empty.
 */
export function createComposerArrival(height: number): ComposerArrival {
	const moves = signal(!reduceMotion());
	const progress = createAnimatedValue(moves() ? 0 : 1);
	let isPlaced = false;

	// At rest the classes give the fill, so that it follows the theme.
	if (moves()) void progress.spring(1, COMPOSER_MOVE).then(() => moves.set(false));

	const lift = progress.interpolate({ inputRange: [0, 1], outputRange: [height - emptyComposerHeight(), 0] });

	return {
		controls: () => (moves() ? { translate: [0, lift] } : undefined),

		fill: (surface) => {
			if (!moves()) return undefined;

			const card = token("card");
			const end = card.slice(0, 7) + FILL_OPACITIES[surface];

			return { backgroundColor: progress.interpolate({ inputRange: [0, 1], outputRange: [card, end] }) };
		},

		place: () => {
			// Another place in the middle of the motion, as in a window of a new size, takes the frame there at once.
			if (isPlaced) progress.set(1);

			isPlaced = true;
		},
	};
}
