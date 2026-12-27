import type { FileMention, FoundFile } from "jade-client";

/**
 * A file or a folder that a text of the person names. The `text` is what stands for it on the screen, such as `@main.rs`:
 * the shortest end of the path that names no other file there. The agent gets the whole path in its place.
 */
export type Mention = {
	text: string;

	/** As the host gave it: from the folder of the session, or absolute for a file of a worktree outside of that. */
	path: string;

	kind: "file" | "folder";
};

/** What a text says between its mentions, and those. */
export type TextPart = { text: string; mention?: Mention };

/** A place in a text, in the units of a string. */
type Place = { start: number; end: number };

type FoundMention = Place & { mention: Mention };

/** The most characters after an `@` that are a search. A longer text is no name of a file. */
const LONGEST_QUERY = 80;

/** What continues a name, so that `@main.rs` is not in `@main.rss`. The host reads the ends of a mention alike. */
const CONTINUES = /^[\p{L}\p{N}/_-]/u;

const BLANK = /\s/;

const nameOf = (path: string) => path.slice(path.lastIndexOf("/") + 1);

/** Where a text has the mentions that it can have. One whose text the person changed is none any more. */
export function findMentions(text: string, mentions: readonly Mention[]): readonly FoundMention[] {
	if (mentions.length === 0) return [];

	// Of two that begin alike, the longer one is there.
	const longestFirst = mentions.toSorted((first, second) => second.text.length - first.text.length);
	const found: FoundMention[] = [];
	let start = text.indexOf("@");

	while (start !== -1) {
		const at = start;
		const mention =
			at > 0 && !BLANK.test(text[at - 1])
				? undefined
				: longestFirst.find(
						(each) => text.startsWith(each.text, at) && !CONTINUES.test(text.slice(at + each.text.length)),
					);

		const end = at + (mention?.text.length ?? 1);

		if (mention) found.push({ start: at, end, mention });

		start = text.indexOf("@", end);
	}

	return found;
}

/** The text in parts, to draw each mention as one. */
export function splitMentions(text: string, mentions: readonly Mention[]): readonly TextPart[] {
	const parts: TextPart[] = [];
	let last = 0;

	for (const { start, end, mention } of findMentions(text, mentions)) {
		if (start > last) parts.push({ text: text.slice(last, start) });

		parts.push({ text: mention.text, mention });
		last = end;
	}

	if (last < text.length || parts.length === 0) parts.push({ text: text.slice(last) });

	return parts;
}

/** What the agent of a session gets for a text: the whole path of each file, and where the host finds it. */
export function toPrompt(text: string, mentions: readonly Mention[]): { text: string; mentions: FileMention[] } {
	const placed: FileMention[] = [];
	let prompt = "";

	for (const { text: part, mention } of splitMentions(text, mentions)) {
		const start = prompt.length;

		prompt += mention ? writePath(mention) : part;

		if (mention) placed.push({ path: mention.path, kind: mention.kind, start, end: prompt.length });
	}

	return { text: prompt, mentions: placed };
}

/** The text of a message as the person wrote it, with the short name of each file in the place of its path. */
export function fromPrompt(
	text: string,
	placed: readonly FileMention[] = [],
): { text: string; mentions: readonly Mention[] } {
	const mentions: Mention[] = [];
	let written = "";
	let last = 0;

	for (const { path, kind, start, end } of placed) {
		const mention = nameMention({ path, kind }, mentions);

		if (!mentions.includes(mention)) mentions.push(mention);

		written += text.slice(last, start) + mention.text;
		last = end;
	}

	return { text: written + text.slice(last), mentions };
}

/** The mention of a file beside those that a text has. Two files of one name get as much of their paths as tells them apart. */
export function nameMention({ path, kind }: Pick<FoundFile, "path" | "kind">, others: readonly Mention[]): Mention {
	const known = others.find((other) => other.path === path);

	if (known) return known;

	const folders = path.split("/");
	const texts = folders.map((_, index) => `@${folders.slice(-index - 1).join("/")}`);
	const text = texts.find((candidate) => others.every((other) => other.text !== candidate)) ?? texts[0];

	return { text, path, kind: kind === "folder" ? "folder" : "file" };
}

/** As `mention_text` of `jade-protocol` writes it, by which the host checks it. */
function writePath({ path, kind }: Mention): string {
	const end = kind === "folder" ? "/" : "";

	return /^[A-Za-z0-9/._-]*[A-Za-z0-9_]$/.test(path) ? `@${path}${end}` : `@"${path}${end}"`;
}

/** The name of a file, and the folder that it is in. */
export function describeFile({ path }: Pick<FoundFile, "path">): { name: string; folder: string } {
	return { name: nameOf(path), folder: path.slice(0, Math.max(0, path.lastIndexOf("/"))) };
}

/**
 * The text after a key that took the last character of a mention away: all of the mention goes with it, as one. Nothing for
 * any other change.
 */
export function withoutMention(
	before: string,
	after: string,
	mentions: readonly Mention[],
): { text: string; caret: number } | undefined {
	if (before.length - after.length !== 1) return undefined;

	const taken = findMentions(before, mentions).find(
		({ end }) => before.slice(0, end - 1) === after.slice(0, end - 1) && before.slice(end) === after.slice(end - 1),
	);

	return taken && { text: before.slice(0, taken.start) + before.slice(taken.end), caret: taken.start };
}

/** What the person looks for: the text from an `@` at the start of a word up to the caret. */
export function readQuery(text: string, caret: number): (Place & { query: string }) | undefined {
	const start = text.slice(0, caret).lastIndexOf("@");
	const query = text.slice(start + 1, caret);

	if (start === -1 || caret - start > LONGEST_QUERY || (start > 0 && !BLANK.test(text[start - 1]))) return undefined;

	// A blank can stand between two parts of a name, and never before the first one or as the end of a line.
	return /^\s|\n| {2}/.test(query) ? undefined : { start, end: caret, query };
}
