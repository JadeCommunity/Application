import type { Theme, Themes, Token } from "./theme";

import { setTheme } from "nsh";

import { defaultThemes, nshTheme, refusedTokens } from "./theme";

let shown: Themes = defaultThemes;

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
		setTheme(nshTheme(shown));
	}

	return refused;
}
