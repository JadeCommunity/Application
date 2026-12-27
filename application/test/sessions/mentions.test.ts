import type { Mention } from "../../src/sessions/mentions";

import { describe, expect, test } from "nsh/test";

import {
	findMentions,
	fromPrompt,
	nameMention,
	readQuery,
	splitMentions,
	toPrompt,
	withoutMention,
} from "../../src/sessions/mentions";

const main: Mention = { text: "@main.rs", path: "source/main.rs", kind: "file" };
const notes: Mention = { text: "@my notes", path: "docs/my notes", kind: "folder" };

describe("finds a mention", () => {
	const textsOf = (text: string, mentions: readonly Mention[] = [main, notes]) =>
		findMentions(text, mentions).map(({ start, end }) => text.slice(start, end));

	test("where its text stands as a word", () => {
		expect(textsOf("@main.rs, then @my notes\nand @main.rs.")).toEqual(["@main.rs", "@my notes", "@main.rs"]);
	});

	test("and none in another word", () => {
		expect(textsOf("me@main.rs @main.rss @main.rs/x (@main.rs) @other.rs")).toEqual([]);
	});

	test("as the longer one of two that begin alike", () => {
		expect(textsOf("@my notes and more", [{ ...notes, text: "@my" }, notes])).toEqual(["@my notes"]);
	});

	test("between the rest of the text", () => {
		expect(splitMentions("See @main.rs now", [main])).toEqual([
			{ text: "See " },
			{ text: "@main.rs", mention: main },
			{ text: " now" },
		]);

		expect(splitMentions("", [main])).toEqual([{ text: "" }]);
	});
});

test("gives the agent the whole path, and reads it back as the person wrote it", () => {
	const text = "🙂 See @main.rs and @my notes";
	const prompt = toPrompt(text, [main, notes]);

	expect(prompt.text).toBe('🙂 See @source/main.rs and @"docs/my notes/"');
	expect(prompt.mentions.map(({ start, end }) => prompt.text.slice(start, end))).toEqual([
		"@source/main.rs",
		'@"docs/my notes/"',
	]);

	expect(fromPrompt(prompt.text, prompt.mentions)).toEqual({ text, mentions: [main, notes] });
});

test("puts a path in quotation marks as the host does", () => {
	const write = (path: string, kind: Mention["kind"] = "file") => toPrompt("@x", [{ text: "@x", path, kind }]).text;

	expect(write(".github/work_flows-2")).toBe("@.github/work_flows-2");
	expect(write("source", "folder")).toBe("@source/");

	for (const path of ["my notes.md", "app/[id].ts", "ação.md", "main.rs#L10", "ends-with-"])
		expect(write(path)).toBe(`@"${path}"`);
});

test("names two files of one name by more of their paths", () => {
	const first = nameMention({ path: "source/main.rs", kind: "file" }, []);
	const second = nameMention({ path: "test/main.rs", kind: "file" }, [first]);

	expect([first.text, second.text]).toEqual(["@main.rs", "@test/main.rs"]);
	expect(nameMention({ path: "source/main.rs", kind: "file" }, [first, second])).toBe(first);
});

describe("takes a mention away as one", () => {
	const take = (before: string, after: string) => withoutMention(before, after, [main]);

	test("with a key at its end", () => {
		expect(take("See @main.rs now", "See @main.r now")).toEqual({ text: "See  now", caret: 4 });
	});

	test("and leaves any other change", () => {
		expect(take("See @main.rs now", "See @main.rs no")).toBeUndefined();
		expect(take("See @main.rs now", "See @man.rs now")).toBeUndefined();
		expect(take("See @main.rs", "See ")).toBeUndefined();
	});
});

describe("looks for the word at the caret", () => {
	const query = (text: string, caret = text.length) => readQuery(text, caret)?.query;

	test("from an @ at the start of a word", () => {
		expect(query("@")).toBe("");
		expect(query("See @comp")).toBe("comp");
		expect(query("One\n@comp")).toBe("comp");
		expect(query("See @composer index")).toBe("composer index");
		expect(query("See @comp and", 9)).toBe("comp");
	});

	test("and not from any other text", () => {
		for (const text of ["", "See", "me@example.com", "See @ this", "@one\nnext", `@${"a".repeat(100)}`])
			expect(query(text)).toBeUndefined();

		expect(query("@comp", 0)).toBeUndefined();
	});
});
