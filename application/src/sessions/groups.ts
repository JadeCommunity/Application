import type { Session, SessionState } from "./session";

/** Sessions of one state, in the order that the list shows them. */
export type SessionGroup = {
	state: SessionState;
	sessions: Session[];
};

const STATES: SessionState[] = ["waiting", "working", "settled"];

/**
 * The sessions as the list shows them, in groups that are never empty. Among those that wait for the person, the one that
 * waits the longest comes first (D-0136). The others keep the order they have.
 */
export function groupSessions(sessions: Session[]): SessionGroup[] {
	return STATES.flatMap((state) => {
		const members = sessions.filter((session) => session.state === state);

		if (members.length === 0) return [];

		if (state === "waiting") members.sort((first, second) => second.ageMinutes - first.ageMinutes);

		return [{ state, sessions: members }];
	});
}
