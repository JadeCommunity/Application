import { expect, test } from "bun:test";

import codePoints from "lucide-static/font/codepoints.json";

import * as icons from "../dist/index.js";

test("every icon of Lucide has a constant with its character", () => {
	const characters = Object.values(codePoints).map((codePoint) => String.fromCodePoint(codePoint));

	expect(new Set<string>(Object.values(icons))).toEqual(new Set(characters));
	expect(icons.squarePenIcon).toBe(String.fromCodePoint(codePoints["square-pen"]) as typeof icons.squarePenIcon);
});

test("the package exports the font of Lucide that draws the characters", async () => {
	const exported = await Bun.file(new URL(import.meta.resolve("@jade/icons/lucide.woff2"))).bytes();
	const lucide = await Bun.file(new URL(import.meta.resolve("lucide-static/font/lucide.woff2"))).bytes();

	expect(exported).toEqual(lucide);
});
