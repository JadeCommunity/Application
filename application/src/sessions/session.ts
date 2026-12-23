/** An agent that the application knows, or `unknown` for one of a plugin that it does not. */
export type AgentName = "claudeCode" | "pi" | "unknown";

/**
 * `waiting` needs the person, `working` runs a turn, and `active` does neither. `settled` is out of the way, where only the
 * person puts a session (D-0130).
 */
export type SessionState = "waiting" | "active" | "working" | "settled";

/** What the person can do with a session that runs no turn: put it out of the way, or make it active again. */
export type Settling = "settle" | "bringBack";

/**
 * What the person can do with a session now. A host settles one that runs a turn only when that ends (D-0041) and does
 * not say that it will, so nothing offers it before.
 */
export function settlingOf(session: Pick<Partial<Session>, "state" | "keepsState"> | undefined): Settling | undefined {
	if (session?.keepsState) return undefined;

	if (session?.state === "active") return "settle";

	return session?.state === "settled" ? "bringBack" : undefined;
}

export type Message = {
	identifier: string;
	role: "person" | "agent";
	text: string;
};

/** Where the person reads in a transcript: the message at the top, and how many points of it are above the edge. */
export type ReadingPlace = {
	message: number;
	offset: number;
};

export type Session = {
	identifier: string;
	project: string;
	title: string;
	host: string;
	agent: AgentName;

	/** The names that the agent gives its model and its effort. */
	model: string;
	effort: string;

	state: SessionState;

	/** The person cannot settle it or bring it back now, because its host is away or has no way to do it. */
	keepsState?: boolean;

	/** The minutes since the session last changed. */
	ageMinutes: number;
	linesAdded: number;
	linesRemoved: number;
	transcript: Message[];
};

/** What a session runs with, and where. A session that has not started yet has only this. */
export type SessionSettings = Pick<Session, "project" | "host" | "agent" | "model" | "effort">;

/** A session that waits for its first message, as the list names it. */
export type UnstartedSession = SessionSettings & { title: string; state?: undefined };
