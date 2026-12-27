import { describe, expect, test } from "nsh/test";

import { bundledThemes } from "../../src/themes/bundled";
import { strengthen } from "../../src/themes/contrast";
import { contrast } from "../colors";

const SURFACES = ["background", "sidebar", "card", "muted"];

/** What each color reaches on every surface, unless white or black does not reach it there either. */
const TARGETS = {
	foreground: 12,
	"muted-foreground": 8.5,
	tertiary: 7,
	primary: 7,
	positive: 7,
	negative: 7,
	attention: 4.5,
	border: 3,
};

for (const kind of ["dark", "light"] as const)
	describe(`more contrast in the ${kind} themes`, () => {
		const end = kind === "dark" ? "#ffffff" : "#000000";

		for (const { theme } of bundledThemes[kind])
			test(`gives ${theme.name} colors that stand out, on the same surfaces`, () => {
				const { colors } = strengthen(theme);

				for (const surface of SURFACES) expect(colors[surface]).toBe(theme.colors[surface]);

				for (const [token, target] of Object.entries(TARGETS))
					for (const surface of SURFACES) {
						const most = contrast(end, colors[surface]);
						const reached = contrast(colors[token], colors[surface]);

						expect([token, surface, reached >= Math.min(target, most) - 0.01]).toEqual([token, surface, true]);
						expect(reached).toBeGreaterThanOrEqual(contrast(theme.colors[token], colors[surface]) - 0.01);
					}

				// The words on a button in the accent do not lose by it.
				const onButton = contrast(colors["primary-foreground"], colors.primary);
				expect(onButton).toBeGreaterThanOrEqual(
					Math.min(4.5, contrast(theme.colors["primary-foreground"], theme.colors.primary)),
				);
			});
	});
