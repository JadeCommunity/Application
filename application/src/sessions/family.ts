import type { Session, SessionState } from "./session";

import { needsPerson } from "./session";

/** The sessions under another one: those that its agent started, those that these started, and so on (T-0204). */
export type Family = {
	/** Those at any level that wait for the person. The one that waits the longest comes first. */
	waiting: readonly Session[];

	/** Those that the session started itself and that go on, because they work or something under them does. */
	working: readonly Session[];

	/** The others that it started itself. The one that ended last comes first. */
	finished: readonly Session[];

	/** Both of these in the order in which they started, so that none moves as it ends. */
	own: readonly Session[];

	/** How many stand how, at every level. */
	counts: FamilyCounts;
};

export type FamilyCounts = {
	waiting: number;
	working: number;
	finished: number;

	/** Those of the ones that wait which the host paused, so nothing of them runs. */
	paused: number;
};

export type Families = {
	/** By the identifier of the session that they are under. One that has none under it is not here. */
	under: ReadonlyMap<string, Family>;

	/** The session that each one stands under. */
	parents: ReadonlyMap<string, string>;
};

const NO_FAMILIES: Families = { under: new Map(), parents: new Map() };

const isSettled = ({ state }: Session) => state === "settled";

const count = (family: Family | undefined) => family?.counts ?? { waiting: 0, working: 0, finished: 0, paused: 0 };

const byAge = (first: Session, second: Session) => first.ageMinutes - second.ageMinutes;

/**
 * The sessions by what they stand under. That is the session whose agent started them, unless the person settled only one
 * of both: a settled session is out of the way, and one that goes on after its supervisor settled is not.
 */
export function readFamilies(sessions: readonly Session[]): Families {
	if (sessions.every(({ parent }) => parent === undefined)) return NO_FAMILIES;

	const known = new Map(sessions.map((session) => [session.identifier, session]));
	const started = new Map<string, Session[]>();
	const parents = new Map<string, string>();

	for (const session of sessions) {
		const parent = known.get(session.parent ?? "");

		if (!parent || isSettled(parent) !== isSettled(session)) continue;

		parents.set(session.identifier, parent.identifier);
		started.set(parent.identifier, [...(started.get(parent.identifier) ?? []), session]);
	}

	const under = new Map<string, Family>();

	const read = (parent: string): Family | undefined => {
		const members = started.get(parent);

		if (!members || under.has(parent)) return under.get(parent);

		const all = members.map((session) => ({ session, family: read(session.identifier) }));
		const waiting = all.flatMap(({ session, family }) => [
			...(needsPerson(session) ? [session] : []),
			...(family?.waiting ?? []),
		]);

		const working: Session[] = [];
		const finished: Session[] = [];

		for (const { session, family } of all) {
			if (needsPerson(session)) continue;

			const goesOn = session.state === "working" || countLive(family) > 0;

			(goesOn ? working : finished).push(session);
		}

		const sum = (kind: keyof FamilyCounts) => all.reduce((total, { family }) => total + count(family)[kind], 0);

		const family = {
			waiting: waiting.toSorted((first, second) => byAge(second, first)),
			// In the order in which they started, so that no row moves while they work.
			working,
			finished: finished.toSorted(byAge),
			own: all.flatMap(({ session }) => (needsPerson(session) ? [] : [session])),
			counts: {
				waiting: waiting.length,
				working: working.length + sum("working"),
				finished: finished.length + sum("finished"),
				paused: waiting.filter(({ state }) => state !== "waiting").length,
			},
		};

		under.set(parent, family);

		return family;
	};

	for (const parent of started.keys()) read(parent);

	return { under, parents };
}

/**
 * The sessions that have a row under another one in the list. One that ended has none, however it ended: the panel keeps
 * all of them. `keepsRow` says which of those stay all the same.
 */
export function rowsUnder({ waiting, own, finished }: Family, keepsRow: (session: string) => boolean): Session[] {
	return [...waiting, ...own.filter((session) => !finished.includes(session) || keepsRow(session.identifier))];
}

/** How many are under a session, at every level. */
export function sizeOf(family: Family | undefined): number {
	const { waiting, working, finished } = count(family);

	return waiting + working + finished;
}

/** How many of them did not end, at every level. */
export function countLive(family: Family | undefined): number {
	return count(family).waiting + count(family).working;
}

/** How many of them can be stopped. One that the host paused stands still already, until the person lets it go on. */
export function countStoppable(family: Family | undefined): number {
	return countLive(family) - count(family).paused;
}

/** The state that the list puts a session under: the most urgent one of itself and of all that is under it. */
export function standingOf(session: Session, family: Family | undefined): SessionState {
	if (isSettled(session)) return "settled";

	if (needsPerson(session) || count(family).waiting > 0) return "waiting";

	return count(family).working > 0 ? "working" : session.state;
}

/** The minutes since a session last changed, or for how long the first one under it waits for the person. */
export function ageOf(session: Session, family: Family | undefined): number {
	const [longest] = family?.waiting ?? [];

	if (longest === undefined) return session.ageMinutes;

	return needsPerson(session) ? Math.max(session.ageMinutes, longest.ageMinutes) : longest.ageMinutes;
}

/** What a session stands under, from the nearest one to the top. */
export function wayUp({ parents }: Families, session: string): string[] {
	const way: string[] = [];
	let next = parents.get(session);

	while (next !== undefined && !way.includes(next)) {
		way.push(next);
		next = parents.get(next);
	}

	return way;
}

/**
 * The sessions that a session comes from, from the first one to the one that started it. It has all of them, also where the
 * list shows one on its own because the person settled the other.
 */
export function originsOf(session: Session, find: (identifier: string) => Session | undefined): Session[] {
	const origins: Session[] = [];
	let next = session.parent;

	while (next !== undefined) {
		const origin = find(next);

		if (!origin || origins.includes(origin)) break;

		origins.unshift(origin);
		next = origin.parent;
	}

	return origins;
}
