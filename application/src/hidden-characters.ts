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

// The joiners and the selector that an emoji needs, and the joiners between the letters of a script such as the Arabic one.
const NEEDED = [
	String.raw`(?<=\p{Emoji})\uFE0F`,
	String.raw`(?<=[\p{Extended_Pictographic}\p{Emoji_Modifier}\uFE0F])\u200D(?=\p{Extended_Pictographic})`,
	String.raw`(?<=(?!${PLAIN_LETTER})[\p{L}\p{M}])[\u200C\u200D](?=(?!${PLAIN_LETTER})[\p{L}\p{M}])`,
	"\r(?=\n)",
].join("|");

const UNSEEN = new RegExp(
	[
		String.raw`(?<needed>${NEEDED})`,
		String.raw`(?<emptyLines>\n(?:[^\S\n]*\n){${EMPTY_LINES},})`,
		String.raw`(?<characters>(?:${HIDDEN_CHARACTER}|[\u2028\u2029])+)`,
		String.raw`(?<gap>(?:[^\S\n]|\u2800){${LONGEST_GAP + 1},})`,
		String.raw`(?<stack>(?<=\p{M}{${STACKED_MARKS - 1}})\p{M}+)`,
	].join("|"),
	"gu",
);

/**
 * Splits a text into what a person sees and marks for what they would miss, such as ⟨U+202E⟩ for a character that turns the
 * text around and ⟨↵ ×40⟩ for 40 empty lines. Whoever wrote the text can write the same signs, so a mark needs a look of
 * its own.
 */
export function markHidden(text: string): ShownPiece[] {
	const pieces: ShownPiece[] = [];
	let end = 0;

	for (const { 0: found, index, groups = {} } of text.matchAll(UNSEEN)) {
		if (groups.needed !== undefined) continue;

		if (index > end) pieces.push({ text: text.slice(end, index), isMark: false });

		const isLines = groups.emptyLines !== undefined;

		if (isLines) pieces.push({ text: "\n", isMark: false });

		pieces.push({ text: describe(found, groups), isMark: true });

		if (isLines) pieces.push({ text: "\n", isMark: false });

		end = index + found.length;
	}

	if (end < text.length || pieces.length === 0) pieces.push({ text: text.slice(end), isMark: false });

	return pieces;
}

/** The same as one text, for a place where a mark cannot have a look of its own. */
export function showHidden(text: string): string {
	return markHidden(text)
		.map((piece) => piece.text)
		.join("");
}

/** The same with every line where it is, for a text whose lines have numbers. */
export function showHiddenInLines(text: string): string {
	return text
		.split("\n")
		.map((line) => (line.endsWith("\r") ? `${showHidden(line.slice(0, -1))}\r` : showHidden(line)))
		.join("\n");
}

/** Whether a text has characters that nobody would see, or that turn the others around. A gap has none. */
export function hasHidden(text: string): boolean {
	return [...text.matchAll(UNSEEN)].some(({ groups = {} }) => (groups.characters ?? groups.stack) !== undefined);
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
