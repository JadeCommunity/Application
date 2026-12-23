import type { Session, SessionState } from "./session";

/** Sessions of one state, in the order that the list shows them. */
export type SessionGroup = {
	state: SessionState;
	sessions: Session[];
};

/** The groups from what needs the person most to what is out of the way. */
const STATES: SessionState[] = ["waiting", "active", "working", "settled"];

/**
 * The sessions as the list shows them, in groups that are never empty. Among those that wait for the person, the one that
 * waits the longest comes first (D-0136), and among the others the one that changed last.
 */
export function groupSessions(sessions: Session[]): SessionGroup[] {
	return STATES.flatMap((state) => {
		const members = sessions.filter((session) => session.state === state);

		if (members.length === 0) return [];

		const direction = state === "waiting" ? -1 : 1;
		members.sort((first, second) => direction * (first.ageMinutes - second.ageMinutes));

		return [{ state, sessions: members }];
	});
}
