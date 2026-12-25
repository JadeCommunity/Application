/** An agent that the application knows, or `unknown` for one of a plugin that it does not. */
export type AgentName = "claudeCode" | "pi" | "unknown";

/**
 * `waiting` needs the person, `working` runs a turn, and `active` does neither. `settled` is out of the way, where only the
 * person puts a session (D-0130).
 */
export type SessionState = "waiting" | "active" | "working" | "settled";

/** What the person can do with a session: put it out of the way, or take that back. */
export type Settling = "settle" | "bringBack";

/** What the person can do with a session now. One that runs a turn settles when that ends, and until then it can be kept. */
export function settlingOf(session: Partial<Session> | undefined): Settling | undefined {
	if (!session?.state || session.keepsState) return undefined;

	return session.state === "settled" || session.settlesAfterTurn ? "bringBack" : "settle";
}

/** What that does, as the key of its text in `session`. */
export function settlingName(
	session: Partial<Session> | undefined,
): "settle" | "settleAfterTurn" | "keep" | "bringBack" {
	const hasTurn = session?.state === "working" || session?.state === "waiting";

	if (hasTurn) return session.settlesAfterTurn ? "keep" : "settleAfterTurn";

	return session?.state === "settled" ? "bringBack" : "settle";
}

/** What the list says of a session that an agent started. */
export type StartedWork = {
	/** The session whose agent started it. */
	by: string;

	/** What it does now, or what it waits for, in a few words. */
	doing: string;

	/** What it cost until now, in dollars, as its agent says it. */
	cost: number;

	/** The person ended its last turn, so it goes on only when somebody writes to it. */
	isStopped?: boolean;
};

export type Session = {
	identifier: string;

	/** Another session started it. */
	started?: StartedWork;

	/** The name of its project. A session without one runs in a temporary folder of its own (D-0143). */
	project?: string;

	/** The absolute path of the folder of its project, on its host. */
	folder?: string;

	title: string;
	host: string;
	agent: AgentName;
	state: SessionState;

	/** The person cannot settle it or bring it back now, because its host is away or has no way to do it. */
	keepsState?: boolean;

	/** The person settled it while a turn runs, so it is out of the way once that ends. */
	settlesAfterTurn?: boolean;

	/** Its queue is paused, so the prompts in it wait for the person. */
	queuePaused?: boolean;

	/** The minutes since the session last changed. */
	ageMinutes: number;
	linesAdded: number;
	linesRemoved: number;
};

/** A session that waits for its first message, as the list names it. */
export type UnstartedSession = Pick<Session, "project" | "title" | "host" | "agent">;
