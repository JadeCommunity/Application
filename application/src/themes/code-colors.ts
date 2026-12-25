import type { ThemeKind } from "./theme";

/**
 * The colors of code, which follow no theme (D-0122), by the names that NSH gives them.
 *
 * The dark ones are those of NSH, which would use the light ones in both appearances without them. NSH made its light ones
 * for white, and on the darkest card of a light theme its keywords have 3.44 to 1. These have the same hues and reach 4.5
 * to 1 there, also on the lines that a change adds and removes.
 */
export const codeColors = {
	dark: {
		"syntax-keyword": "#c4a7ff",
		"syntax-title": "#82b8ff",
		"syntax-number": "#f5b27a",
		"syntax-string": "#9fd68a",
		"syntax-type": "#6fd3d8",
		"syntax-attribute": "#f0c674",
	},
	light: {
		"syntax-keyword": "#623ca7",
		"syntax-title": "#054ea9",
		"syntax-number": "#8e3500",
		"syntax-string": "#105e27",
		"syntax-type": "#085a69",
		"syntax-attribute": "#734800",
	},
} satisfies Record<ThemeKind, Record<string, string>>;
