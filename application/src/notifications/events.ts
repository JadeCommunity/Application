import type { Session } from "../sessions/session";
import type { SessionSummary } from "jade-client";

/** What a person can be told about. A turn that they stopped is none of these (D-0051). */
export const notifiedEvents = ["permission", "question", "finished", "failed"] as const;

export type NotifiedEvent = (typeof notifiedEvents)[number];

/** The events of a session that waits for the person. */
export const asks = ["permission", "question"] as const;

/** What happened to a session in the list, before the host tells the rest: it asks for something, or its turn ended. */
export type Happening = "asks" | "ended";

const hasTurn = (session: Session | undefined) => session?.state === "working" || session?.state === "waiting";

/**
 * What happened between two states of a session. A session whose queue goes on stays `working` between two turns, so nothing
 * happened then (D-0158).
 */
export function happeningOf(before: Session | undefined, now: Session): Happening | undefined {
	if (now.state === "waiting") return "asks";

	return hasTurn(before) && !hasTurn(now) ? "ended" : undefined;
}

/** What to tell the person about a session, if anything. */
export function eventOf(happening: Happening, session: Session, summary: SessionSummary): NotifiedEvent | undefined {
	if (happening === "asks") {
		const [first] = summary.waiting;

		if (first === undefined) return undefined;

		return first === "question" ? "question" : "permission";
	}

	// Another turn runs since then.
	if (summary.turn !== "idle" || summary.stopReason === "cancelled") return undefined;

	if (summary.stopReason !== "turnEnded") return "failed";

	// The person put the session out of the way for when it is done, and it is.
	return session.state === "settled" ? undefined : "finished";
}
