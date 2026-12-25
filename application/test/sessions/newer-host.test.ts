import type { Agent, Unknown } from "jade-client";

import { setLocale } from "nsh/i18n";
import { expect, test } from "nsh/test";

import { nameNeed } from "../../src/sessions/agents";

/** A value that this version does not know, as a newer host sends it. */
const NEWER = "teleport" as Unknown;

test("says that an agent cannot start in a state of a newer host", () => {
	setLocale("en");

	const agent: Agent = { identifier: "pi", name: "Pi", plugin: "pi", state: NEWER };

	expect(nameNeed(agent)).toBe("Cannot start");
	expect(nameNeed({ ...agent, state: "missing" })).toBe("Not installed");
});
