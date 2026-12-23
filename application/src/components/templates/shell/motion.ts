import { reduceMotion } from "nsh";

import { REDUCED_FADE_MILLISECONDS } from "../../motion";

// better-motion: a panel enters in 350 to 450 ms, here at the short end because the person moves it often, and an exit
// runs shorter than its enter.
export const OPENING_SECONDS = 0.35;
export const CLOSING_SECONDS = 0.25;

/**
 * How long what comes or goes with a side fades: as long as the side moves, so that neither ends first, or the
 * fade that replaces the movement when the person asks for less motion.
 */
export function fadeMilliseconds(opening: boolean): number {
	if (reduceMotion()) return REDUCED_FADE_MILLISECONDS;

	return (opening ? OPENING_SECONDS : CLOSING_SECONDS) * 1000;
}
