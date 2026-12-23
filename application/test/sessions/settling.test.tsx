import type { AccessibilityNode, App } from "nsh/test";

import { expect, open, test } from "nsh/test";

import { sessions as samples } from "../../src/sessions/fixtures";
import { groupSessions } from "../../src/sessions/groups";
import { createSessions } from "../../src/sessions/state";
import { defaultThemes } from "../../src/themes/theme";

const WINDOW = { platform: "macos", width: 1200, height: 780 } as const;

function readable(node: AccessibilityNode | null): AccessibilityNode[] {
	return node === null ? [] : [node, ...node.children.flatMap(readable)];
}

/** The headings of the groups and the titles under them, with the state that each row says. */
function list(application: App): string[] {
	return readable(application.accessibility()).flatMap((view) => {
		if (view.role === "header") return [`# ${view.name}`];

		const [row, title, state] = /^(.+), (Waiting for you|Active|Working|Settled)[,.]/.exec(view.name) ?? [];

		return view.role === "button" && row !== undefined ? [`${title}: ${state}`] : [];
	});
}

/** The name of what has the mark of the open session: its row, or the heading of the group that hides it. */
function marked(application: App, colorScheme: "light" | "dark" = "light"): string[] {
	const mint = `${defaultThemes[colorScheme].colors.primary}14`;

	return readable(application.accessibility()).flatMap(({ role, name }) =>
		role === "button" && application.viewStyle(`role:button[${name}]`)?.backgroundColor === mint ? [name] : [],
	);
}

test("moves a session between the states as its turns do", () => {
	const sessions = createSessions(samples);
	const stateOf = (identifier: string) => sessions.find(identifier)?.state;

	sessions.endTurn("runner");
	expect(stateOf("runner")).toBe("active");
	expect(groupSessions(sessions.all()).map(({ state, sessions: members }) => [state, members.length])).toEqual([
		["waiting", 1],
		["active", 2],
		["settled", 1],
	]);

	// An answer to what waits for the person keeps its wait.
	sessions.send("shell", "Yes");
	expect(stateOf("shell")).toBe("waiting");

	// A prompt clears the mark of a settled one (D-0041).
	sessions.send("recordings", "Once more");
	expect(sessions.find("recordings")).toMatchObject({ state: "working", ageMinutes: 0 });
});

test("opens the first session of the list, whatever comes first in the data", async () => {
	const application = await open("./crowded.tsx", WINDOW);

	expect(marked(application)).toEqual([
		"Waiting since yesterday, Waiting for you, yesterday. Application, Claude Code on MacBook Pro",
	]);
});

test("folds the settled sessions under their count, and keeps the group as the person left it", async () => {
	const application = await open("./crowded.tsx", WINDOW);
	const rows = () => list(application).filter((row) => row.endsWith(": Settled")).length;
	const isExpanded = () =>
		readable(application.accessibility()).find(({ role, name }) => role === "button" && name === "Settled 12")
			?.expanded;

	expect([list(application).at(-1), rows(), isExpanded()]).toEqual(["# Settled 12", 0, false]);

	await application.press("text:Settled");
	expect([rows(), isExpanded()]).toEqual([12, true]);

	for (let press = 0; press < 2; press += 1) await application.keyboard.press("mod+b");
	expect(rows()).toBe(12);

	await application.press("text:Settled");
	for (let press = 0; press < 2; press += 1) await application.keyboard.press("mod+b");
	expect(rows()).toBe(0);

	// What opens comes in sight, and the person can fold the group over it.
	await application.openWithUrl("jade://session/more-11");
	expect(rows()).toBe(12);
	await application.press("text:Settled");
	expect(rows()).toBe(0);
	for (let press = 0; press < 2; press += 1) await application.keyboard.press("mod+b");
	expect(rows()).toBe(0);
});

test("shows what a search finds in the folded group, and folds it again after the search", async () => {
	const application = await open("../../src/index.tsx", WINDOW);

	await application.type("Search sessions", "recordings");
	expect(list(application)).toEqual(["# Settled 1", "Replay the recordings of Pi: Settled"]);

	// Nothing to fold: what the search found shows.
	expect(readable(application.accessibility()).filter(({ expanded }) => expanded !== undefined)).toEqual([]);

	await application.keyboard.press("escape");
	expect(list(application).at(-1)).toBe("# Settled 1");
});
