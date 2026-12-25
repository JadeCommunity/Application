import type { Families, Family } from "./family";
import type { Session } from "./session";
import type { Ask, Cost, StopReason } from "jade-client";

/** What the host says of a session that the open one started, besides what the list has of every session (T-0204). */
export type StartedWork = {
	/** The title of the tool call that runs. */
	activity?: string;

	/** For how many minutes its turn runs, or since when it ended. */
	minutes?: number;

	cost?: Cost;

	/** What its agent waits for, whole, so that the person can answer from here. */
	waiting: readonly Ask[];

	/** How its last turn ended. Absent while one runs. */
	stopReason?: StopReason;
};

/** The sessions that the open one started itself, as far as the host has brought them. */
export type StartedSessions = {
	work: ReadonlyMap<string, StartedWork>;

	/** What all under it cost, at every level, those that the person settled included: an amount for each currency. */
	total: readonly Cost[];
};

/** A host that does not say it, or has not yet. The list still has the sessions, with their titles and states. */
export const NOTHING_STARTED: StartedSessions = { work: new Map(), total: [] };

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
		const stopReason = work.get(identifier)?.stopReason;

		return stopReason !== undefined && stopReason !== "turnEnded";
	};

	return {
		waiting,
		working,
		stopped: finished.filter(isStopped),
		finished: finished.filter((session) => !isStopped(session)),
	};
}

/** How many sessions come from one, at every level, also those that the person settled. */
export function countStarted(sessions: readonly Session[], session: string): number {
	const started = new Set([session]);
	let size = 0;

	// One that is before the session that started it needs another round.
	while (size !== started.size) {
		size = started.size;

		for (const { identifier, parent } of sessions)
			if (parent !== undefined && started.has(parent)) started.add(identifier);
	}

	return size - 1;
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
