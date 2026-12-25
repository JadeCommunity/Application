import type { Session, SessionState } from "./session";

/** The sessions that the agent of another one started, by how they stand. */
export type Family = {
	/** Those that wait for the person. The one that waits the longest comes first. */
	waiting: readonly Session[];
	working: readonly Session[];

	/** The person ended their turn. */
	stopped: readonly Session[];

	/** Their turn ended by itself, and the session that started them knows of it. The last one comes first. */
	finished: readonly Session[];
};

const NOBODY: Family = { waiting: [], working: [], stopped: [], finished: [] };

/** The families of the sessions, by the identifier of the one that started them. */
export function readFamilies(sessions: readonly Session[]): ReadonlyMap<string, Family> {
	const members = new Map<string, Session[]>();

	for (const session of sessions) {
		if (!session.started) continue;

		const others = members.get(session.started.by) ?? [];

		others.push(session);
		members.set(session.started.by, others);
	}

	return new Map(
		[...members].map(([parent, all]) => {
			const latest = all.toSorted((first, second) => first.ageMinutes - second.ageMinutes);
			const rests = latest.filter(({ state }) => state === "active" || state === "settled");

			return [
				parent,
				{
					waiting: latest.filter(({ state }) => state === "waiting").toReversed(),

					// Their order is the one in which they started, so that no row moves while they work.
					working: all.filter(({ state }) => state === "working"),
					stopped: rests.filter(({ started }) => started?.isStopped === true),
					finished: rests.filter(({ started }) => started?.isStopped !== true),
				},
			];
		}),
	);
}

/** What a search found, with the session that started each one that it found. The list has no other place for that one. */
export function withFamilies(found: Session[], all: readonly Session[]): Session[] {
	const parents = new Set(found.flatMap(({ started }) => started?.by ?? []));

	if (found.length === all.length || parents.size === 0) return found;

	const shown = new Set(found);

	return all.filter((session) => shown.has(session) || parents.has(session.identifier));
}

/** Those of a session, which are none for most. */
export function familyOf(families: ReadonlyMap<string, Family>, session: string): Family {
	return families.get(session) ?? NOBODY;
}

/** Those whose turn did not end, the ones that wait for the person first. */
export function liveOf({ waiting, working }: Family): Session[] {
	return [...waiting, ...working];
}

/** Those that have a row of their own while the finished ones are folded. */
export function shownOf(family: Family): Session[] {
	return [...liveOf(family), ...family.stopped];
}

export function sizeOf(family: Family): number {
	return shownOf(family).length + family.finished.length;
}

/** What all of them cost, in dollars. */
export function costOf(family: Family): number {
	return [...shownOf(family), ...family.finished].reduce((sum, { started }) => sum + (started?.cost ?? 0), 0);
}

/** The group of the list that a session stands in: that of whatever is the most urgent in it and in its family. */
export function standingOf(session: Session, families: ReadonlyMap<string, Family>): SessionState {
	const { waiting, working } = familyOf(families, session.identifier);

	if (session.state === "waiting" || waiting.length > 0) return "waiting";

	return working.length > 0 ? "working" : session.state;
}
