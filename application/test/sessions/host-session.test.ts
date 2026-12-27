import type { Session as HostSession, Unknown } from "jade-client";

import { setLocale } from "nsh/i18n";
import { describe, expect, test } from "nsh/test";

import { keepUnchanged, toSession } from "../../src/sessions/host-session";
import { settlingOf } from "../../src/sessions/session";

const NOW = 1_781_000_000_000;
const MINUTE = 60_000;

/** The same object each time, as the host tells marks only when they change. */
const MARKS = { linesAdded: 312, linesRemoved: 18 };

const CONTEXT = {
	projects: new Map([["p-1", { name: "Application", folder: "/work/application" }]]),
	isConnected: true,
	host: "Local",
	untitled: "New session",
	marksOf: (session: string) => (session === "s-1" ? MARKS : undefined),
	now: NOW,
};

const SESSION: HostSession = {
	identifier: "s-1",
	agent: "claude-code",
	project: "p-1",
	title: "Draw the shell",
	state: "active",
	waitingForPerson: false,
	settlesAfterTurn: false,
	queuePaused: false,
	wokenTooOften: false,
	createdAt: NOW - 90 * MINUTE,
	updatedAt: NOW - 90 * MINUTE,

	// What the edit tools changed. No screen shows it.
	linesAdded: 7,
	linesRemoved: 7,
};

const map = (changes: Partial<HostSession>, context = CONTEXT) => toSession({ ...SESSION, ...changes }, context);

test("shows a session of a host with the names that a person knows", () => {
	expect(map({})).toEqual({
		identifier: "s-1",
		project: "Application",
		projectIdentifier: "p-1",
		projectLook: { name: "Application", folder: "/work/application" },
		folder: "/work/application",
		title: "Draw the shell",
		host: "Local",
		agent: "claudeCode",
		agentIdentifier: "claude-code",
		state: "active",
		keepsState: false,
		settlesAfterTurn: false,
		queuePaused: false,
		wokenTooOften: false,
		ageMinutes: 90,
		marks: { linesAdded: 312, linesRemoved: 18 },
	});
});

for (const [locale, one, several] of [
	["en", "Image", "3 images"],
	["pt", "Imagem", "3 imagens"],
] as const)
	test(`names a session that began with images alone in the language of the person, in ${locale}`, () => {
		setLocale(locale);

		expect([map({ title: "Image" }).title, map({ title: "3 images" }).title]).toEqual([one, several]);

		// What the person or the agent wrote stays as it is.
		expect(map({ title: "Image of the sidebar" }).title).toBe("Image of the sidebar");
		expect(map({ title: "The 3 images" }).title).toBe("The 3 images");

		setLocale("en");
	});

/** The state of a newer host. */
const PAUSED = "paused" as Unknown;

describe("the state of a session", () => {
	for (const { state, waitingForPerson, shown } of [
		{ state: "working", waitingForPerson: false, shown: "working" },
		{ state: "active", waitingForPerson: false, shown: "active" },
		{ state: "settled", waitingForPerson: false, shown: "settled" },
		{ state: PAUSED, waitingForPerson: false, shown: "active" },
		{ state: "working", waitingForPerson: true, shown: "waiting" },
		{ state: "active", waitingForPerson: true, shown: "waiting" },
		{ state: PAUSED, waitingForPerson: true, shown: "waiting" },
		{ state: "settled", waitingForPerson: true, shown: "settled" },
	] as const)
		test(`is ${shown} for ${state}${waitingForPerson ? " that waits for the person" : ""}`, () => {
			expect(map({ state, waitingForPerson }).state).toBe(shown);
		});
});

test("names a session without a title", () => {
	expect(map({ title: undefined }).title).toBe("New session");
});

test("keeps the identifier of a project that the host no longer lists", () => {
	expect(map({ project: "p-2" }).project).toBe("p-2");
});

test("names no project for a session without one", () => {
	expect(map({ project: undefined }).project).toBeUndefined();
});

test("does not take an agent of another plugin for one that it knows", () => {
	expect(map({ agent: "pi" }).agent).toBe("pi");
	expect(map({ agent: "constructor" }).agent).toBe("unknown");
	expect(map({ agent: "another" }).agent).toBe("unknown");
});

test("counts whole minutes, and none when the clock of the host is ahead", () => {
	expect(map({ updatedAt: NOW - 1.9 * MINUTE }).ageMinutes).toBe(1);
	expect(map({ updatedAt: NOW + MINUTE }).ageMinutes).toBe(0);
});

test("offers what the host can do with a session now", () => {
	expect(settlingOf(map({}))).toBe("settle");
	expect(settlingOf(map({ state: "settled" }))).toBe("bringBack");
	expect(settlingOf(map({ state: "working" }))).toBe("settle");
	expect(settlingOf(map({ state: "working", settlesAfterTurn: true }))).toBe("bringBack");

	for (const state of ["active", "settled", "working"] as const)
		expect(settlingOf(map({ state }, { ...CONTEXT, isConnected: false }))).toBeUndefined();
});

test("keeps a session that shows the same as before, and no other", () => {
	const previous = [map({}), map({ identifier: "s-2" }), map({ identifier: "s-3" })];
	const changed = map({ identifier: "s-2", state: "working" });
	const added = map({ identifier: "s-4" });
	const next = keepUnchanged(previous, [map({ updatedAt: SESSION.updatedAt - 1 }), changed, added]);

	expect(next).toEqual([previous[0], changed, added]);
	expect(next[0]).toBe(previous[0]);
	expect(next[1]).toBe(changed);
});
