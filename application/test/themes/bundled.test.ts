import { describe, expect, test } from "nsh/test";

import { bundledThemes } from "../../src/themes/bundled";
import { codeColors } from "../../src/themes/code-colors";
import { contextColors } from "../../src/themes/context-colors";
import { contrast } from "../colors";

// What the application adds to a theme has to go with each one that comes with it. The tests of the plugin measure the
// colors of the theme itself.
for (const kind of ["dark", "light"] as const)
	describe(`the ${kind} themes that come with the application`, () => {
		for (const { theme } of bundledThemes[kind]) {
			const { card } = theme.colors;

			test(`${theme.name} lets code and the parts of a context be read on its card`, () => {
				const { "context-foreground": _, ...parts } = contextColors[kind];

				for (const [name, color] of Object.entries(codeColors[kind]))
					expect([name, contrast(color, card) >= 4.5]).toEqual([name, true]);

				for (const [name, color] of Object.entries(parts))
					expect([name, contrast(color, card) >= 3]).toEqual([name, true]);
			});
		}
	});
