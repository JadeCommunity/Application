import { describe, expect, test } from "nsh/test";

import { PROJECT_COLORS } from "../../src/sessions/project-look";
import { bundledThemes } from "../../src/themes/bundled";
import { projectColors } from "../../src/themes/project-colors";
import { defaultThemes } from "../../src/themes/theme";
import { contrast, difference, hueDistance, over, SIGHTS } from "../colors";

const sights = Object.keys(SIGHTS) as (keyof typeof SIGHTS)[];

for (const kind of ["dark", "light"] as const) {
	const { "project-foreground": foreground, ...colors } = projectColors[kind];
	const all = Object.entries(colors);

	describe(`the colors of the projects in the ${kind} themes`, () => {
		test("are the ones that a person can choose, in their order", () => {
			expect(all.map(([name]) => name)).toEqual(PROJECT_COLORS.map((color) => `project-${color}`));
		});

		test("let the letter on them be read", () => {
			for (const [name, color] of all) expect([name, contrast(color, foreground) >= 4.5]).toEqual([name, true]);
		});

		test("are told apart by every person", () => {
			for (const sight of sights)
				for (const [index, [name, color]] of all.entries())
					for (const [otherName, other] of all.slice(index + 1))
						expect([sight, name, otherName, difference(color, other, sight) > 0.075]).toEqual([
							sight,
							name,
							otherName,
							true,
						]);
		});

		test("are not the color of what is alive", () => {
			for (const [name, color] of all)
				expect([name, hueDistance(color, defaultThemes[kind].colors.primary) > 20]).toEqual([name, true]);
		});

		for (const { theme } of bundledThemes[kind])
			test(`are seen on every surface of ${theme.name} that has a mark`, () => {
				const { background, card, foreground: text, muted, primary, sidebar } = theme.colors;

				const surfaces = {
					sidebar,
					background,
					card,
					muted,
					"the open session": over(`${primary}14`, sidebar),
					"the marked row of a list": over(`${text}24`, card),
					"a row of the settings": over(`${text}12`, background),
					"a row of the settings under the pointer": over(`${text}17`, background),
				};

				for (const [surface, fill] of Object.entries(surfaces))
					for (const [name, color] of all)
						expect([surface, name, contrast(color, fill) >= 3]).toEqual([surface, name, true]);
			});
	});
}
