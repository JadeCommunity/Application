import type { Families, Family } from "./family";
import type { Session } from "./session";
import type { Ask, Cost, EndedTurn, StartedChanges, StartedEntry } from "jade-client";

const MILLISECONDS_PER_MINUTE = 60_000;

/** What the host says of a session that the open one started, besides what the list has of every session (T-0204). */
export type StartedWork = {
	/** The title of the tool call that runs. */
	activity?: string;

	/** For how many minutes its turn runs, or since when it ended. */
	minutes?: number;

	cost?: Cost;

	/** What its agent waits for, whole, so that the person can answer from here. */
	waiting: readonly Ask[];

	/** How its last turn ended. Absent while one runs, and before the first one. */
	lastTurn?: EndedTurn;
};

/** The sessions that the open one started itself, as far as the host has brought them. */
export type StartedSessions = {
	work: ReadonlyMap<string, StartedWork>;

	/** What all under it cost, at every level, those that the person settled included: an amount for each currency. */
	total: readonly Cost[];
};

/** A host that does not say it, or has not yet. The list still has the sessions, with their titles and states. */
export const NOTHING_STARTED: StartedSessions = { work: new Map(), total: [] };

/** What a host told of them so far, by the session. */
export type ToldSessions = {
	entries: ReadonlyMap<string, StartedEntry>;
	total: readonly Cost[];
};

export const NOTHING_TOLD: ToldSessions = { entries: new Map(), total: [] };

export function applyStartedChanges({ entries, total }: ToldSessions, changes: StartedChanges): ToldSessions {
	const next = new Map(entries);

	for (const session of changes.removed) next.delete(session);

	for (const entry of changes.changed) next.set(entry.session, entry);

	return { entries: next, total: changes.total ?? total };
}

/** What the screens show of that at `now`, in milliseconds. */
export function readStarted({ entries, total }: ToldSessions, now: number): StartedSessions {
	const readWork = ({ activity, since, cost, permissionRequests, questions, lastTurn }: StartedEntry): StartedWork => ({
		activity,
		minutes: since === undefined ? undefined : Math.floor(Math.max(0, now - since) / MILLISECONDS_PER_MINUTE),
		cost,
		waiting: [
			...permissionRequests.map((request) => ({ kind: "permission" as const, ...request })),
			...questions.map((question) => ({ kind: "question" as const, ...question })),
		],
		lastTurn,
	});

	return { work: new Map([...entries].map(([session, entry]) => [session, readWork(entry)])), total };
}

/** What the panel shows of the sessions under one, in its order. */
export type StartedGroups = {
	/** Those at any level that wait for the person, the longest wait first. */
	waiting: readonly Session[];
	working: readonly Session[];

	/** Their last turn did not finish, such as when the person stopped it. */
	stopped: readonly Session[];
	finished: readonly Session[];
};

export function groupStarted({ waiting, working, finished }: Family, { work }: StartedSessions): StartedGroups {
	const isStopped = ({ identifier }: Session) => {
		const lastTurn = work.get(identifier)?.lastTurn;

		return lastTurn !== undefined && lastTurn.stopReason !== "turnEnded";
	};

	return {
		waiting,
		working,
		stopped: finished.filter(isStopped),
		finished: finished.filter((session) => !isStopped(session)),
	};
}

/** A session and all that come from it, at every level, also those that the person settled. */
export function withStarted(sessions: readonly Session[], session: string): ReadonlySet<string> {
	const started = new Set([session]);
	let size = 0;

	// One that is before the session that started it needs another round.
	while (size !== started.size) {
		size = started.size;

		for (const { identifier, parent } of sessions)
			if (parent !== undefined && started.has(parent)) started.add(identifier);
	}

	return started;
}

/** How many sessions come from one. */
export function countStarted(sessions: readonly Session[], session: string): number {
	return withStarted(sessions, session).size - 1;
}

/** The amounts of both lists together, one for each currency. */
export function addCosts(first: readonly Cost[], second: readonly Cost[]): Cost[] {
	const amounts = new Map<string, number>();

	for (const { amount, currency } of [...first, ...second])
		amounts.set(currency, (amounts.get(currency) ?? 0) + amount);

	return [...amounts].map(([currency, amount]) => ({ amount, currency }));
}

/** Whether the panel has something to say about a session: one is under it, or it is under another one itself. */
export function hasStartedView(session: Session, { under }: Families): boolean {
	return session.parent !== undefined || under.has(session.identifier);
}
