import type { CatalogueIcon, Glyph } from "@jade/icons";

import { findGlyph } from "@jade/icons/names";
import { expect, test } from "nsh/test";

import catalogue from "../../packages/icons/dist/catalogue.json";
import { findIcons, titleIcon } from "../src/icon-catalogue";

/** The catalogue as the application reads it, whose types a JSON file does not say. */
const icons = catalogue.map(({ names: [name = "", ...others], glyph, words }): CatalogueIcon => ({
	names: [name, ...others],
	glyph: glyph as Glyph,
	words,
}));

/** The names of the first icons that a search finds. */
const first = (search: string, count = 1) =>
	findIcons(icons, search)
		.slice(0, count)
		.map(({ name }) => name);

test("gives every icon without a search, each with a character that draws it", () => {
	const all = findIcons(icons, " ");

	expect(all.length).toBe(icons.length);
	expect(all.filter(({ name, glyph }) => findGlyph(name) !== glyph)).toEqual([]);
});

for (const [search, name] of [
	["gem", "gem"],
	["square-pen", "square-pen"],
	["Square Pen", "square-pen"],

	// A name of before, and words that only Lucide relates.
	["home", "house"],
	["insect", "bug"],
] as const)
	test(`finds ${name} first by "${search}"`, () => {
		expect(first(search)).toEqual([name]);
	});

test("puts the names that begin with the search before the others, and finds words in any order", () => {
	const found = first("folder", 400);

	expect(found.at(0)).toBe("folder");
	expect(found.findLastIndex((name) => name.startsWith("folder"))).toBeLessThan(
		found.findIndex((name) => !name.startsWith("folder")),
	);

	expect(first("open folder", 3)).toContain("folder-open");
	expect(first("nothing like this")).toEqual([]);
});

test("writes the name of an icon in words", () => {
	expect([titleIcon("square-pen"), titleIcon("a-arrow-down")]).toEqual(["Square pen", "A arrow down"]);
});
