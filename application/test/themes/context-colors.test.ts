import { describe, expect, test } from "nsh/test";

import { contextColors } from "../../src/themes/context-colors";
import { defaultThemes } from "../../src/themes/theme";
import { contrast, difference, hueDistance, SIGHTS } from "../colors";

const sights = Object.keys(SIGHTS) as (keyof typeof SIGHTS)[];

for (const kind of ["dark", "light"] as const) {
	const { colors } = defaultThemes[kind];
	const { "context-foreground": foreground, ...parts } = contextColors[kind];
	const all = Object.entries(parts);

	describe(`the colors of the parts of a context in the ${kind} theme`, () => {
		test("stand out from the card, and their text from them", () => {
			for (const [name, color] of all) {
				expect([name, contrast(color, colors.card) >= 3]).toEqual([name, true]);
				expect([name, contrast(color, foreground) >= 4.5]).toEqual([name, true]);
			}
		});

		test("are told apart by every person, and more so beside each other", () => {
			for (const sight of sights)
				for (const [index, [name, color]] of all.entries())
					for (const [place, [otherName, other]] of all.slice(index + 1).entries()) {
						const least = place === 0 ? 0.09 : 0.045;

						expect([sight, name, otherName, difference(color, other, sight) > least]).toEqual([
							sight,
							name,
							otherName,
							true,
						]);
					}
		});

		test("are none of the colors with a meaning", () => {
			// Gray has no hue.
			for (const [name, color] of all.filter(([name]) => name !== "context-other"))
				for (const token of ["primary", "positive", "negative", "attention"])
					expect([name, token, hueDistance(color, colors[token]) > 15]).toEqual([name, token, true]);
		});
	});
}
