import { expect, test } from "bun:test";

import codePoints from "lucide-static/font/codepoints.json";

import * as icons from "../dist/index.js";

test("every icon of Lucide has a constant with its character", () => {
	const characters = Object.values(codePoints).map((codePoint) => String.fromCodePoint(codePoint));

	expect(new Set<string>(Object.values(icons))).toEqual(new Set(characters));
	expect(icons.squarePenIcon).toBe(String.fromCodePoint(codePoints["square-pen"]) as typeof icons.squarePenIcon);
});
