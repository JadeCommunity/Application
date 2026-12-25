import type { Agent, ContentBlock, ToolCall, Unknown } from "jade-client";

import { brainIcon, wrenchIcon } from "@jade/icons";
import { setLocale } from "nsh/i18n";
import { expect, test } from "nsh/test";

import { describeStep, iconOf, stateOf } from "../../src/components/molecules/step/look";
import { nameNeed } from "../../src/sessions/agents";
import { textOf } from "../../src/sessions/transcript";

/** A value that this version does not know, as a newer host sends it. */
const NEWER = "teleport" as Unknown;

const call = (changes: Partial<ToolCall>) => ({
	kind: "toolCall" as const,
	key: "call",
	changes: [],
	call: {
		identifier: "call",
		title: "send_file",
		category: NEWER,
		status: NEWER,
		content: [],
		locations: [],
		...changes,
	},
});

test("shows a tool call of a newer host as any other, without a word for its status", () => {
	setLocale("en");

	expect(iconOf(call({}))).toBe(wrenchIcon);
	expect(describeStep(call({}), undefined, false)).toEqual(describeStep(call({ category: "other" }), undefined, false));
	expect(stateOf(call({}), true)).toBeUndefined();
	expect(stateOf(call({ status: "failed" }), true)).toBe("failed");
	expect(iconOf({ kind: "thinking", key: "thought", text: "Hm" })).toBe(brainIcon);
});

test("says that an agent cannot start in a state of a newer host", () => {
	setLocale("en");

	const agent: Agent = { identifier: "pi", name: "Pi", plugin: "pi", state: NEWER };

	expect(nameNeed(agent)).toBe("Cannot start");
	expect(nameNeed({ ...agent, state: "missing" })).toBe("Not installed");
});

test("has no text for a block of a newer host", () => {
	const table = { type: NEWER, text: "a | b" };
	const block: ContentBlock = table;

	expect(textOf(block)).toBe("");
});
