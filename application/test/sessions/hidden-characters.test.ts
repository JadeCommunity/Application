import { describe, expect, test } from "nsh/test";

import { hasHidden, markHidden, showHidden, showHiddenInLines } from "../../src/hidden-characters";

describe("shows what a person would miss", () => {
	for (const [name, text, shown] of [
		["turns the text around", "echo \u202Efr- mr\u202C", "echo ⟨U+202E⟩fr- mr⟨U+202C⟩"],
		["isolates a part of the text", "a\u2066b\u2069", "a⟨U+2066⟩b⟨U+2069⟩"],
		["has no width", "exa\u200Bmple.com", "exa⟨U+200B⟩mple.com"],
		["joins letters that need no joiner", "exa\u200Cmple.com", "exa⟨U+200C⟩mple.com"],
		["is a control character", "ls\u001B[8m\rrm", "ls⟨U+001B⟩[8m⟨U+000D⟩rm"],
		["breaks a line and is no line break", "ls\u2028rm", "ls⟨U+2028⟩rm"],
		["is of the block of tags", "ls\u{E0072}\u{E006D}", "ls⟨U+E0072⟩⟨U+E006D⟩"],
		["looks like a blank", "ls\u3164", "ls⟨U+3164⟩"],
		["comes many times", `ls${"\u2063".repeat(3000)}rm`, "ls⟨U+2063 ×3000⟩rm"],
		["comes with others", "ls\u200B\u2063\u200B\u2063rm", "ls⟨U+200B… ×4⟩rm"],
		["stacks on a letter", `e${"\u0301".repeat(300)}`, `e${"\u0301".repeat(4)}⟨U+0301 ×296⟩`],
	] as const)
		test(`a character that ${name}`, () => {
			expect([showHidden(text), hasHidden(text)]).toEqual([shown, true]);
		});

	for (const [name, text, shown] of [
		["empty lines", `ls${"\n".repeat(41)}rm`, "ls\n⟨↵ ×40⟩\nrm"],
		["lines of blanks", "ls\n  \n\t\n \u3000\nrm", "ls\n⟨↵ ×3⟩\nrm"],
		["a gap in a line", `ls${" ".repeat(300)}rm`, "ls⟨␣ ×300⟩rm"],
		["a gap of wide blanks", `ls${"\u3000".repeat(300)}rm`, "ls⟨␣ ×300⟩rm"],
		["a gap of empty letters of Braille", `ls${"\u2800".repeat(300)}rm`, "ls⟨␣ ×300⟩rm"],
	] as const)
		test(name, () => {
			expect([showHidden(text), hasHidden(text)]).toEqual([shown, false]);
		});
});

for (const text of [
	"",
	"cat <<END\n\n\n\t\t- one\r\n                                        - two\nEND",
	"❤️‍🔥 👨‍👩‍👧 👩🏽‍💻 1️⃣ 🇧🇷",
	"می‌خواهم क्‍ष",
	"é ệ e\u0301\u0323 กี่ לשון",
])
	test(`leaves ${JSON.stringify(text)} as it is`, () => {
		expect([markHidden(text), hasHidden(text)]).toEqual([[{ text, isMark: false }], false]);
	});

test("keeps the number of each line, and the ends of lines of Windows", () => {
	expect(showHiddenInLines("a\r\n\n\n\n\n\u200Bb\r\nc\rd")).toBe("a\r\n\n\n\n\n⟨U+200B⟩b\r\nc⟨U+000D⟩d");
});

test("leaves the end of a line of Windows alone after a character that it marks", () => {
	expect(showHidden("ls\u200B\r\nrm")).toBe("ls⟨U+200B⟩\r\nrm");
});

test("marks every place of a text with very many, the first ones by name", () => {
	const pieces = markHidden("a\u200B".repeat(1000));
	const shown = pieces.map(({ text }) => text).join("");

	expect(pieces.length).toBeLessThan(1000);
	expect(shown.startsWith("a⟨U+200B⟩a⟨U+200B⟩")).toBe(true);
	expect(shown.match(/a⟨(?:U\+200B|…)⟩/g)).toHaveLength(1000);
});

test("tells a mark from the same signs in the text", () => {
	expect(markHidden("⟨↵ ×40⟩\u200B")).toEqual([
		{ text: "⟨↵ ×40⟩", isMark: false },
		{ text: "⟨U+200B⟩", isMark: true },
	]);
});
