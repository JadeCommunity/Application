/**
 * A character that is not drawn or that turns the order of the others around, as the source of a regular expression with the
 * flag "u". A line break and a tab are none.
 */
export const HIDDEN_CHARACTER = String.raw`(?:[^\P{Cc}\n\t]|\p{Default_Ignorable_Code_Point}|[\uFFF9-\uFFFB])`;

/** A piece of a text: its own characters, or what stands for some that nobody would see. */
export type ShownPiece = { text: string; isMark: boolean };

/** What takes the place of one mark: this many of one character, or of several. */
const CHARACTERS_ONE_BY_ONE = 3;

/** This many marks on one letter are drawn over the lines around it. No language puts as many. */
const STACKED_MARKS = 5;

/** More blanks in a row than this look like the end of the text. */
const LONGEST_GAP = 40;

/** This many empty lines look like the end of the text, or push what follows out of sight. */
const EMPTY_LINES = 3;

/** The scripts whose letters never need a joiner, so that one between them only hides. */
const PLAIN_LETTER = String.raw`[\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Greek}]`;

/** The most marks with a name. A text with more of them hides something in any case, and its other marks are all alike. */
const NAMED_MARKS = 200;

/** What stands for whatever nobody would see after the last mark with a name. */
const OTHER_MARK = "⟨…⟩";

// These patterns go through texts of 129 KiB (T-0206), and the engine tries a pattern anew at each character. So each one
// starts with what tells most characters apart, and looks around only from there.

/** One of these characters starts whatever nobody would see. */
const SUSPECT = String.raw`[\p{Cc}\p{Default_Ignorable_Code_Point}\p{M}\s\uFFF9-\uFFFB\u2800]`;

// The joiners and the selector that an emoji needs, and the joiners between the letters of a script such as the Arabic one.
const NEEDED = [
	String.raw`\uFE0F(?<=\p{Emoji}\uFE0F)`,
	String.raw`\u200D(?<=[\p{Extended_Pictographic}\p{Emoji_Modifier}\uFE0F]\u200D)(?=\p{Extended_Pictographic})`,
	String.raw`[\u200C\u200D](?<=(?!${PLAIN_LETTER})[\p{L}\p{M}].)(?=(?!${PLAIN_LETTER})[\p{L}\p{M}])`,
	"\r(?=\n)",
].join("|");

const EMPTY = String.raw`(?<emptyLines>\n(?:[^\S\n]*\n){${EMPTY_LINES},})`;
const CHARACTERS = String.raw`(?<characters>(?:(?!\r\n)(?:${HIDDEN_CHARACTER}|[\u2028\u2029]))+)`;

// The other blanks are hidden characters themselves, and end a gap.
const BLANK = String.raw`[ \t\u00A0\u1680\u2000-\u200A\u202F\u205F\u2800\u3000]`;
const GAP = String.raw`(?<gap>(?<!${BLANK})${BLANK}{${LONGEST_GAP + 1},})`;
const STACK = String.raw`(?<stack>\p{M}(?<=\p{M}{${STACKED_MARKS}})\p{M}*)`;

function unseen(parts: readonly string[], flags: "u" | "gu"): RegExp {
	return new RegExp(`(?=${SUSPECT})(?!${NEEDED})(?:${parts.join("|")})`, flags);
}

const UNSEEN = unseen([EMPTY, CHARACTERS, GAP, STACK], "gu");
const UNSEEN_IN_LINES = unseen([CHARACTERS, GAP, STACK], "gu");
const HIDDEN = unseen([CHARACTERS, STACK], "u");

/**
 * Splits a text into what a person sees and marks for what they would miss, such as ⟨U+202E⟩ for a character that turns the
 * text around and ⟨↵ ×40⟩ for 40 empty lines. Whoever wrote the text can write the same signs, so a mark needs a look of
 * its own. In a text with very many marks, only the first ones are pieces of their own.
 */
export function markHidden(text: string): ShownPiece[] {
	return split(text, UNSEEN);
}

function split(text: string, pattern: RegExp): ShownPiece[] {
	const pieces: ShownPiece[] = [];
	let end = 0;
	let marks = 0;

	for (const { 0: found, index, groups = {} } of text.matchAll(pattern)) {
		if (marks === NAMED_MARKS) {
			pieces.push({ text: text.slice(end).replaceAll(pattern, OTHER_MARK), isMark: false });

			return pieces;
		}

		if (index > end) pieces.push({ text: text.slice(end, index), isMark: false });

		const isLines = groups.emptyLines !== undefined;

		if (isLines) pieces.push({ text: "\n", isMark: false });

		pieces.push({ text: describe(found, groups), isMark: true });

		if (isLines) pieces.push({ text: "\n", isMark: false });

		end = index + found.length;
		marks += 1;
	}

	if (end < text.length || pieces.length === 0) pieces.push({ text: text.slice(end), isMark: false });

	return pieces;
}

/** The same as one text, for a place where a mark cannot have a look of its own. */
export function showHidden(text: string): string {
	return textOf(markHidden(text));
}

/** The same with every line where it is, for a text whose lines have numbers. */
export function showHiddenInLines(text: string): string {
	return textOf(split(text, UNSEEN_IN_LINES));
}

export function textOf(pieces: readonly ShownPiece[]): string {
	return pieces.map((piece) => piece.text).join("");
}

/** Whether a text has characters that nobody would see, or that turn the others around. A gap has none. */
export function hasHidden(text: string): boolean {
	return HIDDEN.test(text);
}

/** Whether a text has nothing to read, such as an empty one. */
export function isBlank(text: string | undefined): boolean {
	return text === undefined || /^[\s\u2800]*$/.test(text);
}

function describe(found: string, groups: Record<string, string | undefined>): string {
	if (groups.emptyLines !== undefined) return `⟨↵ ×${found.split("\n").length - 2}⟩`;

	if (groups.gap !== undefined) return `⟨␣ ×${found.length}⟩`;

	const characters = Array.from(found);

	if (characters.length <= CHARACTERS_ONE_BY_ONE)
		return characters.map((character) => `⟨${nameOf(character)}⟩`).join("");

	const isSame = characters.every((character) => character === characters[0]);

	return `⟨${nameOf(characters[0] ?? "")}${isSame ? "" : "…"} ×${characters.length}⟩`;
}

/** The name of a character in Unicode, such as U+202E. */
function nameOf(character: string): string {
	return `U+${(character.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, "0")}`;
}
