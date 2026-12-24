import type { Session, SessionState } from "./session";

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
	return STATES.flatMap((state) => {
		const members = sessions.filter(
			(session) => session.state === state || (movedFrom.get(session.identifier) === state && canComeBack(session)),
		);

		if (members.length === 0) return [];

		const direction = state === "waiting" ? -1 : 1;
		members.sort((first, second) => direction * (first.ageMinutes - second.ageMinutes));

		return [{ state, sessions: members, count: members.filter((session) => session.state === state).length }];
	});
}

/** Whether a session that left its group can go back with a press. One with a turn is where the turn puts it. */
function canComeBack(session: Session): boolean {
	return (session.state === "active" || session.state === "settled") && settlingOf(session) !== undefined;
}
