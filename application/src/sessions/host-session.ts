import type { ProjectLook } from "./project-look";
import type { Session, SessionState } from "./session";
import type { ChangeMarks, Session as HostSession } from "jade-client";

import { findAgent } from "./agents";
import { nameImages } from "./shown-images";

const MILLISECONDS_PER_MINUTE = 60_000;

/** What the screens show of a session that the session does not say itself. */
export type HostContext = {
	projects: ReadonlyMap<string, ProjectLook>;

	/** Whether the host can take a request now. */
	isConnected: boolean;

	/** The name of the host, until hosts have names of their own (D-0019). */
	host: string;

	/** The title of a session until its agent gives one. */
	untitled: string;

	/** What a plugin marks on a session. The lines that the host counts are only those of the edit tools (D-0175). */
	marksOf: (session: string) => ChangeMarks | undefined;

	/** The moment of the ages, in milliseconds. */
	now: number;
};

/** A session of a host as the screens show it. */
export function toSession(session: HostSession, context: HostContext): Session {
	const state = toState(session);
	const project = context.projects.get(session.project ?? "");

	return {
		identifier: session.identifier,
		parent: session.parent,

		// A project that the host does not list any more keeps its identifier as its name.
		project: project?.name ?? session.project,
		projectIdentifier: session.project,
		projectLook: project,
		folder: project?.folder,
		title: session.title ? translateTitle(session.title) : context.untitled,
		host: context.host,
		agent: findAgent(session.agent),
		agentIdentifier: session.agent,
		state,

		// The host takes no request while it is away.
		keepsState: !context.isConnected,
		settlesAfterTurn: session.settlesAfterTurn,
		queuePaused: session.queuePaused,
		wokenTooOften: session.wokenTooOften,

		// Whole, because the list puts the last change first, and two sessions that work would trade places all the time.
		ageMinutes: Math.floor(Math.max(0, context.now - session.updatedAt) / MILLISECONDS_PER_MINUTE),
		marks: context.marksOf(session.identifier),
	};
}

/**
 * The sessions of `next`, where one that shows what it showed in `previous` is the same object as there. Its row is then
 * not drawn again, because a signal compares objects by identity.
 */
export function keepUnchanged(previous: readonly Session[], next: readonly Session[]): Session[] {
	const before = new Map(previous.map((session) => [session.identifier, session]));

	return next.map((session) => {
		const held = before.get(session.identifier);

		return held && isSame(held, session) ? held : session;
	});
}

function isSame(first: Session, second: Session): boolean {
	const names = Object.keys(second) as (keyof Session)[];

	return names.every((name) => first[name] === second[name]);
}

/** The titles that the host gives a session whose first message has only images (T-0022). */
const ONE_IMAGE = "Image";
const SEVERAL_IMAGES = /^(\d+) images$/;

/** A title in the language of the person, when the host wrote it. Any other comes from the person or from the agent. */
function translateTitle(title: string): string {
	if (title === ONE_IMAGE) return nameImages(1);

	const count = SEVERAL_IMAGES.exec(title)?.[1];

	return count === undefined ? title : nameImages(Number(count));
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
