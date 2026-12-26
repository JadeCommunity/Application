import { describe, expect, test } from "nsh/test";

import { bundledThemes } from "../../src/themes/bundled";
import { codeColors } from "../../src/themes/code-colors";
import { contextColors } from "../../src/themes/context-colors";
import { contrast, difference, over } from "../colors";

// What the application adds to a theme has to go with each one that comes with it. The tests of the plugin measure the
// colors of the theme itself.
for (const kind of ["dark", "light"] as const)
	describe(`the ${kind} themes that come with the application`, () => {
		for (const { theme } of bundledThemes[kind]) {
			const { background, card, foreground, muted, primary } = theme.colors;

			test(`${theme.name} lets code and the parts of a context be read on its card`, () => {
				const { "context-foreground": _, ...parts } = contextColors[kind];

				for (const [name, color] of Object.entries(codeColors[kind]))
					expect([name, contrast(color, card) >= 4.5]).toEqual([name, true]);

				for (const [name, color] of Object.entries(parts))
					expect([name, contrast(color, card) >= 3]).toEqual([name, true]);
			});

			test(`${theme.name} lets selected text be read, and its highlight be seen`, () => {
				// A message of the person is on `muted`, which leaves the text of the calmest themes a little less.
				for (const [surface, least] of [
					[background, 4.5],
					[card, 4.5],
					[muted, 4],
				] as const) {
					const highlight = over(`${primary}33`, surface);

					expect(contrast(foreground, highlight)).toBeGreaterThan(least);
					expect(difference(highlight, surface, "full")).toBeGreaterThan(0.07);
				}
			});

			test(`${theme.name} lets the second text of a marked row be read`, () => {
				expect(contrast(theme.colors["muted-foreground"], over(`${foreground}24`, card))).toBeGreaterThan(4.5);
			});

			test(`${theme.name} lets the rows of the queue be read, also one in the hand of the pointer`, () => {
				expect(contrast(theme.colors.tertiary, card)).toBeGreaterThan(3);
				expect(contrast(theme.colors["muted-foreground"], card)).toBeGreaterThan(4.5);
				expect(contrast(foreground, muted)).toBeGreaterThan(4.5);
				expect(contrast(primary, muted)).toBeGreaterThan(3);
			});
		}
	});
