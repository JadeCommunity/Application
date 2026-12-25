import type { Session, SessionState } from "./session";
import type { HostProject, HostSession } from "jade-client";

import { t } from "nsh/i18n";

import { findAgent } from "./agents";
import { formatCount } from "./format";

const MILLISECONDS_PER_MINUTE = 60_000;

/** What the screens show of a session that the session does not say itself. */
export type HostContext = {
	projects: ReadonlyMap<string, Pick<HostProject, "name" | "folder">>;

	/** Whether the host can take a request now. */
	isConnected: boolean;

	/** The name of the host, until hosts have names of their own (D-0019). */
	host: string;

	/** The title of a session until its agent gives one. */
	untitled: string;

	/** The moment of the ages, in milliseconds. */
	now: number;
};

/** A session of a host as the screens show it. */
export function toSession(session: HostSession, context: HostContext): Session {
	const state = toState(session);
	const project = context.projects.get(session.project ?? "");

	return {
		identifier: session.identifier,

		// A project that the host does not list any more keeps its identifier as its name.
		project: project?.name ?? session.project ?? undefined,
		folder: project?.folder,
		title: session.title ? translateTitle(session.title) : context.untitled,
		host: context.host,
		agent: findAgent(session.agent),
		state,

		// The host takes no request while it is away.
		keepsState: !context.isConnected,
		settlesAfterTurn: session.settlesAfterTurn,

		// Whole, because the list puts the last change first, and two sessions that work would trade places all the time.
		ageMinutes: Math.floor(Math.max(0, context.now - session.updatedAt) / MILLISECONDS_PER_MINUTE),
		linesAdded: session.linesAdded,
		linesRemoved: session.linesRemoved,
	};
}

/** The titles that the host gives a session whose first message has only images (T-0022). */
const ONE_IMAGE = "Image";
const SEVERAL_IMAGES = /^(\d+) images$/;

/** A title in the language of the person, when the host wrote it. Any other comes from the person or from the agent. */
function translateTitle(title: string): string {
	if (title === ONE_IMAGE) return t("images.one");

	const count = SEVERAL_IMAGES.exec(title)?.[1];

	return count === undefined ? title : t("images.several", { count: formatCount(Number(count)) });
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
