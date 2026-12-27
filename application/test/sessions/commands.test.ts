import { describe, expect, test } from "nsh/test";

import { findCommands, readCommandQuery } from "../../src/sessions/commands";
import { commands } from "../../src/sessions/fixtures";

const find = (query: string) => findCommands(commands.pi, query).commands.map(({ name }) => name);

describe("looks for a command", () => {
	const query = (text: string, caret = text.length) => readCommandQuery(text, caret)?.query;

	test("in the first word of a message that begins with a slash", () => {
		expect([query("/"), query("/rev"), query("/review now", 4)]).toEqual(["", "rev", "rev"]);
	});

	test("and nowhere else", () => {
		for (const text of ["", "review", " /review", "See /review", "/review now", "One\n/review"])
			expect(query(text)).toBeUndefined();
	});
});

test("has the commands whose name begins with the query first, and then those that say it", () => {
	expect(find("")).toEqual(commands.pi.map(({ name }) => name));
	expect(find("re")).toEqual(["review", "release-notes"]);
	expect(find("rust")).toEqual(["skill:jade-rust"]);
	expect(find("rele")).toEqual(["release-notes"]);
	expect(find("write")).toEqual(["release-notes", "skill:humanizer"]);
	expect(find("Jade")).toEqual(["skill:jade-rust", "skill:jade-workflow"]);
	expect(find("notes")).toEqual(["release-notes"]);
	expect(find("nothing")).toEqual([]);
});
