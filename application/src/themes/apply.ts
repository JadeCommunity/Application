import type { Theme, Themes, Token } from "./theme";

import { setTheme } from "nsh";

import { strengthen } from "./contrast";
import { defaultThemes, nshTheme, refusedTokens } from "./theme";

let shown: Themes = defaultThemes;

/** The person has the system draw with more contrast. */
let isIncreased = false;

function draw() {
	setTheme(nshTheme(isIncreased ? { dark: strengthen(shown.dark), light: strengthen(shown.light) } : shown));
}

/**
 * Draws the window with `theme` in the appearance of its kind, and keeps the theme of the other kind.
 *
 * Returns the tokens that the theme lacks or gives no readable color. When there are any, the theme is refused and the
 * look stays.
 */
export function applyTheme(theme: Theme): Token[] {
	const refused = refusedTokens(theme);

	if (refused.length === 0) {
		shown = { ...shown, [theme.kind]: theme };
		draw();
	}

	return refused;
}

/** Draws the themes with stronger colors, or with their own again. */
export function increaseContrast(increases: boolean) {
	if (increases === isIncreased) return;

	isIncreased = increases;
	draw();
}
