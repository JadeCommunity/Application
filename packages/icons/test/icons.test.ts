import { expect, test } from "bun:test";

import codePoints from "lucide-static/font/codepoints.json";

import catalogue from "../dist/catalogue.json";
import * as icons from "../dist/index.js";
import { findGlyph } from "../dist/names.js";

test("every icon of Lucide has a constant with its character", () => {
	const characters = Object.values(codePoints).map((codePoint) => String.fromCodePoint(codePoint));

	expect(new Set<string>(Object.values(icons))).toEqual(new Set(characters));
	expect(icons.squarePenIcon).toBe(String.fromCodePoint(codePoints["square-pen"]) as typeof icons.squarePenIcon);
});

test("finds an icon by its name, by a name of before, and not by one that the font does not draw", () => {
	expect(findGlyph("square-pen")).toBe(icons.squarePenIcon);

	// The first name in the text, a name that another one begins with, and one that Lucide gave to another icon.
	expect(findGlyph("activity")).toBe(icons.activityIcon);
	expect(findGlyph("pen")).toBe(icons.penIcon);
	expect(findGlyph("edit")).toBe(findGlyph("square-pen"));

	for (const name of ["github", "nothing-like-this", "", "pen\n"]) expect(findGlyph(name)).toBeUndefined();
});

test("the catalogue has each icon once, with its related words", () => {
	expect(catalogue.length).toBeGreaterThan(2000);
	expect(new Set(catalogue.map(({ glyph }) => glyph)).size).toBe(catalogue.length);
	expect(catalogue.filter(({ names, glyph }) => names.some((name) => findGlyph(name) !== glyph))).toEqual([]);
	expect(catalogue.find(({ names }) => names[0] === "bug")?.words).toContain("insect");
	expect(catalogue.find(({ names }) => names.includes("home"))?.names[0]).toBe("house");
});

test("the package exports the font of Lucide that draws the characters", async () => {
	const exported = await Bun.file(new URL(import.meta.resolve("@jade/icons/lucide.woff2"))).bytes();
	const lucide = await Bun.file(new URL(import.meta.resolve("lucide-static/font/lucide.woff2"))).bytes();

	expect(exported).toEqual(lucide);
});
