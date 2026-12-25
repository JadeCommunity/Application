import type { Session, SessionState } from "./session";

import { readFamilies, standingOf } from "./family";
import { settlingOf } from "./session";

/** Sessions of one state, in the order that the list shows them. */
export type SessionGroup = {
	state: SessionState;

	/** Those of the state, and those that left it and keep their place. */
	sessions: Session[];

	/** How many have the state. */
	count: number;
};

/** The groups from what needs the person most to what is out of the way. */
const STATES: SessionState[] = ["waiting", "active", "working", "settled"];

/**
 * The sessions as the list shows them, in groups that are never empty. Among those that wait for the person, the one that
 * waits the longest comes first (D-0136), and among the others the one that changed last.
 *
 * `movedFrom` holds the group that a session was in before the person settled it or brought it back. The session keeps its
 * place there, and also has one in its new group.
 */
export function groupSessions(
	sessions: Session[],
	movedFrom: ReadonlyMap<string, SessionState> = new Map(),
): SessionGroup[] {
	const families = readFamilies(sessions);

	// One that a session started stands with that, unless the search found it alone.
	const identifiers = new Set(families.size === 0 ? [] : sessions.map(({ identifier }) => identifier));
	const heads = sessions.filter(({ started }) => !started || !identifiers.has(started.by));

	return STATES.flatMap((state) => {
		const members = heads.filter(
			(session) =>
				standingOf(session, families) === state ||
				(movedFrom.get(session.identifier) === state && canComeBack(session)),
		);

		if (members.length === 0) return [];

		const direction = state === "waiting" ? -1 : 1;
		members.sort((first, second) => direction * (first.ageMinutes - second.ageMinutes));

		return [
			{ state, sessions: members, count: members.filter((session) => standingOf(session, families) === state).length },
		];
	});
}

/** Whether a session that left its group can go back with a press. One with a turn is where the turn puts it. */
function canComeBack(session: Session): boolean {
	return (session.state === "active" || session.state === "settled") && settlingOf(session) !== undefined;
}
