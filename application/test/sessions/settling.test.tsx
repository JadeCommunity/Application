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

/** The name of what has the mark of the open session: its row. */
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
