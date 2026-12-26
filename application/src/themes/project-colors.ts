import type { ThemeKind } from "./theme";

/**
 * The colors that a person can give to the mark of a project (T-0208), and what is drawn on them. The host keeps the name
 * of one, so a name never changes and never goes, and only its values do.
 *
 * They are the application's and not a theme's, because they only work as a set: a person who does not see red and green
 * alike, or blue and yellow, tells each from the others. Each has 3 to 1 against every surface with a mark in the themes
 * that come with the application, and 4.5 to 1 against what is on it. That needs light colors in the dark and dark ones in
 * the light, so orange is nearly a brown there. `test/themes/project-colors.test.ts` measures all of it. None has the hue
 * of the mint of Jade, which marks what is alive (D-0092).
 */
export const projectColors = {
	dark: {
		"project-foreground": "#0e0f0f",
		"project-red": "#ee6c66",
		"project-orange": "#fa9f5b",
		"project-yellow": "#fdd007",
		"project-green": "#c2e5a3",
		"project-teal": "#4cf3f0",
		"project-blue": "#6795fa",
		"project-violet": "#bfaff3",
		"project-pink": "#c083ab",
	},
	light: {
		"project-foreground": "#ffffff",
		"project-red": "#8c434c",
		"project-orange": "#572407",
		"project-yellow": "#7d6702",
		"project-green": "#3a550d",
		"project-teal": "#01717e",
		"project-blue": "#002a82",
		"project-violet": "#6549b5",
		"project-pink": "#7e074e",
	},
} satisfies Record<ThemeKind, Record<string, string>>;
