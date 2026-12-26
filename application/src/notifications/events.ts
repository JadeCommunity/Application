import type { Family } from "../sessions/family";
import type { Session } from "../sessions/session";
import type { SessionSummary } from "jade-client";

import { countLive } from "../sessions/family";

/** What a person can be told about. A turn that they stopped is none of these (D-0051). */
export const notifiedEvents = ["permission", "question", "finished", "failed"] as const;

export type NotifiedEvent = (typeof notifiedEvents)[number];

/** The events of a session that waits for the person. */
export const asks = ["permission", "question"] as const;

/** What happened to a session in the list, before the host tells the rest: it asks for something, its turn ended, or the host
 * paused it because sessions woke it too often. */
export type Happening = "asks" | "ended" | "paused";

const hasTurn = (session: Session | undefined) => session?.state === "working" || session?.state === "waiting";

/**
 * What happened between two states of a session. A session whose queue goes on stays `working` between two turns, so nothing
 * happened then (D-0158).
 */
export function happeningOf(before: Session | undefined, now: Session): Happening | undefined {
	if (now.state === "waiting") return "asks";

	if (now.wokenTooOften === true && before?.wokenTooOften !== true) return "paused";

	return hasTurn(before) && !hasTurn(now) ? "ended" : undefined;
}

/** Where a session stands among those that agents started. */
export type Place = {
	/** Another session started it, and hears how its turn ended. */
	isUnder: boolean;

	/** The sessions under it. */
	family?: Family;
};

/**
 * What to tell the person about a session, if anything. Whatever asks for them does, from any depth. The end of a turn goes
 * to the session that started this one, and one that waits for others is not done (T-0204).
 */
export function eventOf(
	happening: Happening,
	session: Session,
	summary: SessionSummary,
	{ isUnder, family }: Place,
): NotifiedEvent | undefined {
	// Only the person lets it go on, so it is told from any depth.
	if (happening === "paused") return "failed";

	if (happening === "asks") {
		const [first] = summary.waiting;

		if (first === undefined) return undefined;

		return first === "question" ? "question" : "permission";
	}

	// Another turn runs since then.
	if (summary.turn !== "idle" || summary.stopReason === "cancelled" || isUnder) return undefined;

	if (summary.stopReason !== "turnEnded") return "failed";

	if (countLive(family) > 0) return undefined;

	// The person put the session out of the way for when it is done, and it is.
	return session.state === "settled" ? undefined : "finished";
}
