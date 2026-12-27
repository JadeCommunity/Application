import { expect, test } from "nsh/test";

import { choosePlacing, countLines, listHeight } from "../../src/components/molecules/agent-picker/placing";
import { FAVORITES, groupLines } from "../../src/sessions/model-lines";
import { fewAgents } from "./models";

const TWO = fewAgents.slice(0, 2);

const groupsOf = (agents = TWO, query = "", opened = ["claude-code"], hasFavorites = true) =>
	groupLines(agents, {
		query,
		hasFavorites,
		isFavorite: ({ model }) => model.name === "Opus 5.5",
		opened: new Set(opened),
	});

const linesIn = (groups: ReturnType<typeof groupsOf>) =>
	groups.map(({ identifier, count, lines }) => [identifier, count, lines.map(({ model }) => model.name)]);

test("has the lines of the groups that are open, and the number of all", () => {
	expect(linesIn(groupsOf())).toEqual([
		[FAVORITES, 1, []],
		["claude-code", 3, ["Opus 5.5", "Sonnet 5.5", "Haiku 5.5"]],
		["pi", 2, []],
	]);

	expect(groupsOf(TWO, "", [], false).map(({ identifier }) => identifier)).toEqual(["claude-code", "pi"]);
});

test("has all that a search finds, with nothing folded and without the favorites", () => {
	expect(linesIn(groupsOf(TWO, "pro GEM", []))).toEqual([["pi", 1, ["Gemini 3.5 Pro"]]]);
	expect(groupsOf(TWO, "nothing")).toEqual([]);

	// The name of an agent finds all of its models.
	expect(linesIn(groupsOf(TWO, "claude"))).toEqual([["claude-code", 3, ["Opus 5.5", "Sonnet 5.5", "Haiku 5.5"]]]);
});

test("counts the lines with every heading, and the room for the group that opens next", () => {
	expect(countLines(groupsOf())).toEqual({ first: 6, most: 8 });

	// One agent alone has no heading.
	expect(countLines(groupsOf(TWO.slice(0, 1), "", ["claude-code"], false))).toEqual({ first: 3, most: 3 });
});

test("cuts the last line in its middle where not all of them fit", () => {
	const lines = (height: number) => (height - 8) / 28;

	expect(lines(listHeight(8))).toBe(8);
	expect(lines(listHeight(40))).toBe(9.5);
	expect(lines(listHeight(8, 360))).toBe(6.5);
});

test("opens the panel where every heading is in sight, and over its button where no side has that room", () => {
	const lines = { first: 6, most: 8 };
	const place = (top: number, windowHeight: number, wanted: "top" | "bottom" = "bottom") =>
		choosePlacing(wanted, { top, bottom: top + 28, windowHeight }, lines);

	expect(place(200, 900)).toEqual({ placement: "bottom", offset: 6 });
	expect(place(426, 780)).toEqual({ placement: "top", offset: 6 });
	expect(place(700, 780, "top")).toEqual({ placement: "top", offset: 6 });

	// It ends 8 points over the edge of the window.
	expect(place(226, 480)).toEqual({ placement: "top", offset: -246 });
});
