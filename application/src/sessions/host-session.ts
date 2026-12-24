import type { AgentName, Session, SessionState } from "./session";
import type { HostProject, HostSession } from "jade-client";

const MILLISECONDS_PER_MINUTE = 60_000;

/** The agents of the default plugins, by the identifiers that their plugins give them. */
const AGENTS: ReadonlyMap<string, AgentName> = new Map([
	["claude-code", "claudeCode"],
	["pi", "pi"],
]);

/** What the screens show of a session that the session does not say itself. */
export type HostContext = {
	projects: ReadonlyMap<string, Pick<HostProject, "name">>;

	/** Whether the host can take a request now. */
	isConnected: boolean;

	/** The name of the host, until hosts have names of their own (D-0019). */
	host: string;

	/** The title of a session until its agent gives one. */
	untitled: string;

	/** The moment of the ages, in milliseconds. */
	now: number;
};

/**
 * A session of a host as the screens show it.
 *
 * The host does not send the transcript, the model and the effort with its list, so they are empty here (T-0126).
 */
export function toSession(session: HostSession, context: HostContext): Session {
	const state = toState(session);

	return {
		identifier: session.identifier,
		project: toProject(session, context),
		title: session.title ?? context.untitled,
		host: context.host,
		agent: AGENTS.get(session.agent) ?? "unknown",
		model: "",
		effort: "",
		state,

		// The host has no method to bring a session back, and takes no request while it is away.
		keepsState: state === "settled" || !context.isConnected,

		// Whole, because the list puts the last change first, and two sessions that work would trade places all the time.
		ageMinutes: Math.floor(Math.max(0, context.now - session.updatedAt) / MILLISECONDS_PER_MINUTE),
		linesAdded: session.linesAdded,
		linesRemoved: session.linesRemoved,
		transcript: [],
	};
}

/** The name of the project of a session, which is empty for a session without one (D-0143). */
function toProject(session: HostSession, context: HostContext): string {
	const identifier = session.project ?? "";

	return context.projects.get(identifier)?.name ?? identifier;
}

/**
 * The host keeps apart what a session does and whether it waits for the person, and the screens show one state. A session
 * that waits says so while its turn runs, because the turn cannot go on without the person (D-0069). A settled one is out
 * of the way whatever it does, and a state of a newer host is as good as active.
 */
function toState(session: HostSession): SessionState {
	if (session.state === "settled") return "settled";

	if (session.waitingForPerson) return "waiting";

	return session.state === "working" ? "working" : "active";
}
