import type { Session, SessionState } from "../../src/sessions/session";

import { describe, expect, test } from "nsh/test";

import { withLeaving } from "../../src/components/molecules/started-rows/places";
import { placeItems } from "../../src/components/molecules/title-menu/items";
import {
	ageOf,
	countLive,
	originsOf,
	readFamilies,
	rowsUnder,
	sizeOf,
	standingOf,
	wayUp,
} from "../../src/sessions/family";
import { groupSessions } from "../../src/sessions/groups";

const session = (identifier: string, parent?: string, state: SessionState = "active", ageMinutes = 0): Session => ({
	identifier,
	parent,
	state,
	ageMinutes,
	title: identifier,
	host: "MacBook Pro",
	agent: "pi",
	linesAdded: 0,
	linesRemoved: 0,
});

const names = (sessions: readonly Session[] = []) => sessions.map(({ identifier }) => identifier);

/** The rows under a session, by how they stand. */
function familyUnder(sessions: Session[], parent: string) {
	const family = readFamilies(sessions).under.get(parent);

	return { waiting: names(family?.waiting), working: names(family?.working), finished: names(family?.finished) };
}

/** A session under another, five levels deep, whose last one has that state. */
const deep = (state: SessionState) => [
	session("one"),
	session("two", "one"),
	session("three", "two"),
	session("four", "three"),
	session("five", "four"),
	session("six", "five", state, 7),
];

describe("the sessions under another one", () => {
	test("are those that wait, those that work and those that ended", () => {
		const sessions = [
			session("top", undefined, "working"),
			session("second", "top", "working", 1),
			session("ended long ago", "top", "active", 50),
			session("asks", "top", "waiting", 2),
			session("asks longer", "top", "waiting", 9),
			session("first", "top", "working", 30),
			session("ended", "top", "active", 5),
		];

		expect(familyUnder(sessions, "top")).toEqual({
			waiting: ["asks longer", "asks"],
			working: ["second", "first"],
			finished: ["ended", "ended long ago"],
		});
	});

	test("have a row while they go on, and one that ended has it only when something keeps it", () => {
		const sessions = [
			session("top"),
			session("first", "top", "working"),
			session("ended", "top"),
			session("last", "top", "working"),
			session("asks", "top", "waiting"),
		];

		const family = readFamilies(sessions).under.get("top");
		const rows = (kept?: string) => family && names(rowsUnder(family, (name) => name === kept));

		expect(rows()).toEqual(["asks", "first", "last"]);
		expect(rows("ended")).toEqual(["asks", "first", "ended", "last"]);
	});

	test("leave a place that closes under the one that they followed", () => {
		const places = (...all: string[]) => all.map((name) => ({ session: session(name), isLeaving: false }));
		const after = (now: string[], last: string[]) =>
			withLeaving(places(...now), places(...last)).map(({ session: { identifier }, isLeaving }) =>
				isLeaving ? `(${identifier})` : identifier,
			);

		expect(after(["a", "d"], ["a", "b", "c", "d"])).toEqual(["a", "(b)", "(c)", "d"]);
		expect(after(["b", "new"], ["a", "b"])).toEqual(["(a)", "b", "new"]);
		expect(after([], ["a"])).toEqual(["(a)"]);
	});

	test("bring one that waits to the top from any depth", () => {
		const { under } = readFamilies(deep("waiting"));

		for (const parent of ["one", "two", "three", "four", "five"])
			expect(names(under.get(parent)?.waiting)).toEqual(["six"]);

		expect(familyUnder(deep("waiting"), "one").working).toEqual(["two"]);
	});

	test("go on while something under them works, and end with the last of it", () => {
		expect(familyUnder(deep("working"), "one")).toEqual({ waiting: [], working: ["two"], finished: [] });
		expect(familyUnder(deep("active"), "one")).toEqual({ waiting: [], working: [], finished: ["two"] });
	});

	test("bring one that the host paused to the top too, because only the person lets it go on", () => {
		const paused = deep("active").map((each) => (each.identifier === "four" ? { ...each, wokenTooOften: true } : each));
		const family = readFamilies(paused).under.get("one");

		expect(names(family?.waiting)).toEqual(["four"]);
		expect(groupSessions(paused)[0].state).toBe("waiting");

		// Once the person settled it, it is out of the way.
		const settled = [{ ...session("paused", undefined, "settled"), wokenTooOften: true }];
		expect(groupSessions(settled)[0].state).toBe("settled");
	});

	test("are counted at every level", () => {
		const { under } = readFamilies([...deep("waiting"), session("other", "three", "working"), session("done", "one")]);
		const family = under.get("one");

		expect(family?.counts).toEqual({ waiting: 1, working: 5, finished: 1, paused: 0 });
		expect([sizeOf(family), countLive(family), sizeOf(under.get("six"))]).toEqual([7, 6, 0]);
	});

	test("stand on their own when the person settled only one of both", () => {
		const { parents } = readFamilies([
			session("top"),
			session("settled", "top", "settled"),
			session("old", undefined, "settled"),
			session("goes on", "old", "working"),
			session("went with it", "old", "settled"),
		]);

		expect([...parents]).toEqual([["went with it", "old"]]);
	});

	test("stand on their own without the one that started them, as in a search", () => {
		expect(names(groupSessions([session("two", "one", "working")])[0]?.sessions)).toEqual(["two"]);
	});

	test("know what they are under", () => {
		expect(wayUp(readFamilies(deep("active")), "four")).toEqual(["three", "two", "one"]);
		expect(wayUp(readFamilies(deep("active")), "one")).toEqual([]);
	});
});

test("a session knows where it comes from, also after the person settled a part of the way", () => {
	const sessions = deep("active").map((each) =>
		each.identifier === "two" ? { ...each, state: "settled" as const } : each,
	);
	const find = (identifier: string) => sessions.find((each) => each.identifier === identifier);

	expect(names(originsOf(sessions[3], find))).toEqual(["one", "two", "three"]);
	expect(originsOf(sessions[0], find)).toEqual([]);
	expect(originsOf(session("alone", "deleted"), find)).toEqual([]);
});

describe("the group of a session with others under it", () => {
	test("is that of what needs the person most", () => {
		const groups = (state: SessionState) =>
			groupSessions([...deep(state), session("alone")]).map((group) => [group.state, names(group.sessions)]);

		expect(groups("waiting")).toEqual([
			["waiting", ["one"]],
			["active", ["alone"]],
		]);

		expect(groups("working")).toEqual([
			["active", ["alone"]],
			["working", ["one"]],
		]);
	});

	test("puts it where the longest wait under it belongs", () => {
		const sessions = [
			...deep("waiting"),
			session("asks", undefined, "waiting", 3),
			session("older", undefined, "waiting", 8),
		];

		expect(names(groupSessions(sessions)[0]?.sessions)).toEqual(["older", "one", "asks"]);
	});

	test("is the settled one once the person settled it, with those under it", () => {
		const settled = [session("top", undefined, "settled"), session("under", "top", "settled")];

		expect(standingOf(settled[0], readFamilies(settled).under.get("top"))).toBe("settled");
		expect(groupSessions(settled).map((group) => [group.state, group.count])).toEqual([["settled", 1]]);
	});

	test("has its own age while nothing waits", () => {
		const sessions = [session("top", undefined, "active", 4), session("under", "top", "active", 90)];

		expect(ageOf(sessions[0], readFamilies(sessions).under.get("top"))).toBe(4);
	});
});

describe("the menu behind the title of a session", () => {
	test("says where the session is, and lists those that it comes from", () => {
		const [round, task, review] = [session("round"), session("task", "round"), session("review", "task")];
		const [place, origins] = placeItems({ ...review, project: "Jade" }, [round, task]);

		expect([place.label, place.subtitle, place.disabled]).toEqual(["Jade", "MacBook Pro", true]);
		expect(origins.items?.map(({ id }) => id)).toEqual(["round", "task"]);
	});

	test("has only the place for a session that comes from no other", () => {
		expect(placeItems(session("round"), []).map(({ id }) => id)).toEqual(["place"]);
	});
});
