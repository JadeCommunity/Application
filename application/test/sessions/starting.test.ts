import type { Agent } from "../../src/sessions/control-source";
import type { Session } from "../../src/sessions/session";

import { expect, test } from "nsh/test";

import { agents, sessions } from "../../src/sessions/fixtures";
import { createSamples } from "../../src/sessions/samples";
import { createStarting, withModel } from "../../src/sessions/starting";

const [claudeCode, pi, codex] = agents;

function startingWith(initial: Session[], offered: Agent[] = agents) {
	return createStarting(createSamples(initial, { agents: offered }));
}

test("takes the project of the open session, or the last one used, or none", () => {
	const starting = startingWith(sessions);
	const [open] = sessions;
	const alone: Session = { ...open, identifier: "alone", project: undefined, ageMinutes: 0 };

	expect(starting.projectAfter(sessions[1])).toBe("Host");
	expect(starting.projectAfter(undefined)).toBe("Application");

	// The open one has none, and so does the new one. A newer session without a project does not hide the last project.
	expect(startingWith([alone, ...sessions]).projectAfter(alone)).toBeUndefined();
	expect(startingWith([alone, ...sessions.slice(1)]).projectAfter(undefined)).toBe("Host");
	expect(startingWith([]).projectAfter(undefined)).toBeUndefined();
});

test("starts with the model used last, and with the effort and the mode that go with it", () => {
	const starting = startingWith(sessions);

	// Nobody used a model yet, so it is the first one of the agent of the newest session.
	expect(starting.complete({ project: "Host" })).toEqual({
		project: "Host",
		agent: "claude-code",
		model: "opus",
		effort: "high",
		mode: "default",
	});

	starting.remember({ agent: "claude-code", model: "sonnet", effort: "low", mode: "acceptEdits" });

	// Only the session that got it runs with less to ask.
	expect(starting.complete({})).toMatchObject({ model: "sonnet", effort: "low", mode: "default" });

	starting.remember({ agent: "pi", model: "google/gemini-3.5-pro", effort: "high" });
	expect(starting.complete({})).toMatchObject({ agent: "pi", model: "google/gemini-3.5-pro", effort: "high" });
});

test("starts with an agent that can start, and with none when no agent can", () => {
	const missing: Agent[] = [{ ...claudeCode, state: "missing" }, codex];

	expect(startingWith(sessions, [...missing, pi]).complete({})).toMatchObject({ agent: "pi", effort: "medium" });
	expect(startingWith(sessions, missing).complete({ project: "Host" })).toEqual({ project: "Host" });
	expect(startingWith(sessions, []).complete({})).toEqual({});
});

test("keeps the effort where the other model has it, and the mode with the same agent", () => {
	const settings = { project: "Host", agent: "claude-code", model: "opus", effort: "low", mode: "plan" };
	const [, sonnet, haiku] = claudeCode.models;

	expect(withModel(settings, claudeCode, sonnet)).toEqual({ ...settings, model: "sonnet" });
	expect(withModel({ ...settings, effort: "max" }, claudeCode, haiku)).toEqual({
		...settings,
		model: "haiku",
		effort: undefined,
	});

	expect(withModel(settings, pi, pi.models[1])).toMatchObject({ agent: "pi", effort: "low", mode: undefined });
	expect(withModel({ ...settings, effort: "max" }, pi, pi.models[0])).toMatchObject({ effort: "medium" });
});
