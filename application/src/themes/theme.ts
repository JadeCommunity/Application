import jadeDark from "@jade/plugins/plugins/jade-themes/themes/jade-dark.json";
import jadeLight from "@jade/plugins/plugins/jade-themes/themes/jade-light.json";
import contract from "@jade/plugins/schemas/theme.schema.json";

import { codeColors } from "./code-colors";
import { contextColors } from "./context-colors";
import { projectColors } from "./project-colors";

/** Whether a theme draws light text on dark surfaces or dark text on light ones. The window shows one theme of each (D-0108). */
export type ThemeKind = "dark" | "light";

/** A color of the contract of a theme (D-0122), which the classes of the views name. */
export type Token = keyof typeof contract.properties.colors.properties;

/** A theme of a theme plugin. It comes from outside the application, so its colors may lack a token (`refusedTokens`). */
export type Theme = {
	readonly name: string;
	readonly kind: ThemeKind;
	readonly colors: Readonly<Record<string, string>>;
};

export type Themes = Readonly<Record<ThemeKind, Theme>>;

const tokens = contract.properties.colors.required as Token[];
const color = new RegExp(contract.$defs.color.pattern);

/** The themes of the default theme plugin, for when no host gives another (D-0027, D-0062). */
export const defaultThemes: Themes = {
	dark: { ...jadeDark, kind: "dark" },
	light: { ...jadeLight, kind: "light" },
};

/** The tokens of the contract that `theme` lacks, or whose value is not a color as the contract writes it. */
export function refusedTokens(theme: Theme): Token[] {
	return tokens.filter((token) => !color.test(theme.colors[token]));
}

/**
 * `themes` as `setTheme` and the `theme` of nsh.json take them: the tokens of the contract, the colors of the parts of a
 * context, of code and of the marks of projects, and those of NSH that a component of nsh/base draws with and whose own color would not fit.
 */
export function nshTheme(themes: Themes) {
	const colors = (theme: Theme) => ({
		...contextColors[theme.kind],
		...codeColors[theme.kind],
		...projectColors[theme.kind],
		...Object.fromEntries(tokens.map((token) => [token, theme.colors[token]])),
		destructive: theme.colors.negative,
		// NSH gives comments less than 4.5 to 1. The other colors of code reach it on `card`.
		"syntax-comment": theme.colors.tertiary,
	});

	// A theme gives colors only, so the radius is the application's.
	return { cssVars: { theme: { radius: "8px" }, light: colors(themes.light), dark: colors(themes.dark) } };
}
