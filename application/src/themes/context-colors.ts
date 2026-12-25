import type { ThemeKind } from "./theme";

/**
 * The colors of what fills a context, one for each kind of part, and the text on them.
 *
 * They are the application's and not a theme's, because they only work as a set: each is told apart from the others and
 * from the accent also by a person who does not see red and green alike, stands out from `card` with 3 to 1, and gives
 * its text 4.5 to 1. `test/themes/context-colors.test.ts` measures all of it. In the themes of Jade none is near the hue of
 * `primary`, `positive`, `negative` or `attention`, which have a meaning (D-0092). In another theme one can be, such as the
 * blue of the tools where the accent is blue, and the names under the bar say which part each one is.
 */
export const contextColors = {
	dark: {
		"context-foreground": "#0e0f0f",
		"context-system-prompt": "#b7bcd6",
		"context-system-tools": "#6f91d9",
		"context-mcp-tools": "#b46381",
		"context-project-instructions": "#e5b098",
		"context-skills": "#978227",
		"context-messages": "#a8a3f7",
		"context-tool-uses": "#3186a2",
		"context-other": "#a2a39e",
	},
	light: {
		"context-foreground": "#ffffff",
		"context-system-prompt": "#3b405d",
		"context-system-tools": "#4361a6",
		"context-mcp-tools": "#a15c75",
		"context-project-instructions": "#683216",
		"context-skills": "#7b6704",
		"context-messages": "#4b418c",
		"context-tool-uses": "#287e9a",
		"context-other": "#535450",
	},
} satisfies Record<ThemeKind, Record<string, string>>;
