import type { ProjectLook } from "./project-look";
import type { ChangeMarks } from "jade-client";

/** An agent that the application knows, or `unknown` for one of a plugin that it does not. */
export type AgentName = "claudeCode" | "pi" | "unknown";

/**
 * `waiting` needs the person, `working` runs a turn, and `active` does neither. `settled` is out of the way, where only the
 * person puts a session (D-0130).
 */
export type SessionState = "waiting" | "active" | "working" | "settled";

/** Whether a session waits for the person: its agent asks for something, or only they let it go on. */
export function needsPerson({ state, wokenTooOften }: Pick<Session, "state" | "wokenTooOften">): boolean {
	return state === "waiting" || (state === "active" && wokenTooOften === true);
}

/** What the person can do with a session: put it out of the way, or take that back. */
export type Settling = "settle" | "bringBack";

/** What the person can do with a session now. One that runs a turn settles when that ends, and until then it can be kept. */
export function settlingOf(session: Partial<Session> | undefined): Settling | undefined {
	if (!session?.state || session.keepsState) return undefined;

	return session.state === "settled" || session.settlesAfterTurn ? "bringBack" : "settle";
}

/** Whether settling a session or keeping it only takes effect once its turn ends. */
export function settlesLater({ state }: Pick<Session, "state">): boolean {
	return state === "working" || state === "waiting";
}

/** What that does, as the key of its text in `session`. */
export function settlingName(
	session: Partial<Session> | undefined,
): "settle" | "settleAfterTurn" | "keep" | "bringBack" {
	if (session?.state && settlesLater({ state: session.state }))
		return session.settlesAfterTurn ? "keep" : "settleAfterTurn";

	return session?.state === "settled" ? "bringBack" : "settle";
}

export type Session = {
	identifier: string;

	/** The session whose agent started this one. Without it a person did. */
	parent?: string;

	/** The name of its project. A session without one runs in a temporary folder of its own (D-0143). */
	project?: string;

	/** The identifier of its project. Two projects can have the same name. */
	projectIdentifier?: string;

	/** What its mark is drawn from. It is the same object while the project does not change. */
	projectLook?: ProjectLook;

	/** The absolute path of the folder of its project, on its host. */
	folder?: string;

	title: string;
	host: string;
	agent: AgentName;

	/** The identifier of the agent in its host, which also tells those apart that this version does not know. */
	agentIdentifier?: string;
	state: SessionState;

	/** The person cannot settle it or bring it back now, because its host is away or has no way to do it. */
	keepsState?: boolean;

	/** The person settled it while a turn runs, so it is out of the way once that ends. */
	settlesAfterTurn?: boolean;

	/** Its queue is paused, so the prompts in it wait for the person. */
	queuePaused?: boolean;

	/** The host paused it, because other sessions woke its agent too often without a word of the person. */
	wokenTooOften?: boolean;

	/** The minutes since the session last changed. */
	ageMinutes: number;

	/** What a plugin says about what it changed. It is the same object while that does not change. */
	marks?: ChangeMarks;
};

/** A session that waits for its first message, as the list names it. */
export type UnstartedSession = Pick<Session, "project" | "projectLook" | "title" | "host" | "agent">;
