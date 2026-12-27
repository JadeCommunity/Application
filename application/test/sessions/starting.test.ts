import type { SampleSession } from "../../src/sessions/samples";
import type { Agent, Project } from "jade-client";

import { expect, test } from "nsh/test";

import { readPreferences } from "../../src/preferences/preferences";
import { newSessionChoices } from "../../src/sessions/choices";
import { agents, sessions } from "../../src/sessions/fixtures";
import { createModelShelf } from "../../src/sessions/model-shelf";
import { createSamples } from "../../src/sessions/samples";
import { withModel } from "../../src/sessions/starting";
import { createSessions } from "../../src/sessions/state";

const [claudeCode, pi, codex] = agents;

function startingWith(initial: SampleSession[], offered: Agent[] = agents) {
	return createSessions(createSamples(initial, { agents: offered })).starting;
}

/** The project that a new session takes while the session with that identifier is open, or while none is. */
function projectAfter(initial: SampleSession[], open?: string, projects?: Project[]) {
	const { find, starting } = createSessions(createSamples(initial, { projects }));

	return starting.projectAfter(find(open));
}

test("takes the project of the open session, or the last one used, or none", () => {
	const [open] = sessions;
	const alone: SampleSession = { ...open, identifier: "alone", project: undefined, ageMinutes: 0 };

	expect(projectAfter(sessions, "runner")).toBe("Host");
	expect(projectAfter(sessions)).toBe("Application");

	// The open one has none, and so does the new one. A newer session without a project does not hide the last project.
	expect(projectAfter([alone, ...sessions], "alone")).toBeUndefined();
	expect(projectAfter([alone, ...sessions.slice(1)])).toBe("Host");
	expect(projectAfter([])).toBeUndefined();
});

test("takes the project of the open session and not another one of the same name", () => {
	const [open] = sessions;
	const projects = ["/work/jade", "/backup/jade"].map((folder) => ({
		identifier: folder,
		name: "Jade",
		folder,
		folderExists: true,
		worktrees: { newWorktree: false },
	}));

	const inEach = projects.map(({ identifier, name }, index): SampleSession => ({
		...open,
		identifier,
		project: name,
		projectIdentifier: identifier,
		ageMinutes: index,
	}));

	for (const { identifier } of projects) expect(projectAfter(inEach, identifier, projects)).toBe(identifier);

	// The last one used, while none is open.
	expect(projectAfter(inEach.toReversed(), undefined, projects)).toBe("/work/jade");
	expect(projectAfter(inEach, "/backup/jade", projects.slice(0, 1))).toBeUndefined();
});

test("starts with the model used last, and with the effort and the mode that go with it", () => {
	const starting = startingWith(sessions);

	// Nobody used a model yet, so it is the first one of the agent of the newest session.
	expect(starting.complete({ project: "Host" })).toEqual({
		project: "Host",
		agent: "claude-code",
		model: { model: "opus", effort: "high" },
		mode: "default",
	});

	starting.remember({ agent: "claude-code", model: { model: "sonnet", effort: "low" } });

	// The mode is that of the agent, whatever the last session ran in.
	expect(starting.complete({})).toMatchObject({ model: { model: "sonnet", effort: "low" }, mode: "default" });

	starting.remember({ agent: "pi", model: { model: "google/gemini-3.5-pro", effort: "high" } });
	expect(starting.complete({})).toMatchObject({
		agent: "pi",
		model: { model: "google/gemini-3.5-pro", effort: "high" },
	});
});

test("starts with an agent that can start, and with none when no agent can", () => {
	const missing: Agent[] = [{ ...claudeCode, state: "missing" }, codex];

	expect(startingWith(sessions, [...missing, pi]).complete({})).toMatchObject({
		agent: "pi",
		model: { effort: "medium" },
	});

	expect(startingWith(sessions, missing).complete({ project: "Host" })).toEqual({ project: "Host" });
	expect(startingWith(sessions, []).complete({})).toEqual({});
});

test("takes an effort that the model has, or its default, and keeps the mode with the same agent", () => {
	const settings = {
		project: "Host",
		agent: "claude-code",
		model: { model: "opus", effort: "low" },
		mode: "plan",
	};

	const [, sonnet, haiku] = claudeCode.models ?? [];

	expect(withModel(settings, claudeCode, sonnet, "max")).toEqual({
		...settings,
		model: { model: "sonnet", effort: "max" },
	});

	// The effort of one model says nothing about another one.
	expect(withModel(settings, claudeCode, sonnet)).toMatchObject({ model: { model: "sonnet", effort: "high" } });
	expect(withModel(settings, claudeCode, haiku, "max")).toMatchObject({ model: { model: "haiku", effort: undefined } });
	expect(withModel(settings, pi, pi.models?.[1])).toMatchObject({
		agent: "pi",
		model: { effort: "low" },
		mode: undefined,
	});

	expect(withModel(settings, pi, pi.models?.[0], "max")).toMatchObject({ model: { effort: "medium" } });
});

test("gives a model to an agent whose models come after it", () => {
	const settings = { project: "Host", agent: "pi" };
	const withoutModels = { ...pi, models: undefined };

	expect(startingWith(sessions, [claudeCode, withoutModels]).complete(settings)).toMatchObject({
		agent: "pi",
		model: undefined,
	});

	expect(startingWith(sessions).complete(settings)).toMatchObject({
		agent: "pi",
		model: { model: "openai/gpt-5.5", effort: "medium" },
	});
});

test("leaves out an agent whose plugin is off, and has no choice of a model when every plugin is", () => {
	const off = (agent: Agent): Agent => ({ ...agent, state: "pluginOff" });
	const offeredWith = (offered: Agent[]) => {
		const sessionsOf = createSessions(createSamples(sessions, { agents: offered }));

		return newSessionChoices(sessionsOf, {
			settings: sessionsOf.starting.complete({}),
			onChange: () => {},
			onNewProject: () => {},
			refresh: { isRunning: false, run: () => {} },
			shelf: createModelShelf(
				() => readPreferences(null, []),
				() => {},
			),
		}).model?.agents.map(({ identifier }) => identifier);
	};

	expect(offeredWith([claudeCode, off(pi), codex])).toEqual(["claude-code", "codex"]);
	expect(offeredWith([off(claudeCode), off(pi)])).toBeUndefined();
});
