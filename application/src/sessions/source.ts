import type { HostLink } from "../host/link";
import type { OpenHostSession } from "./host-open-session";
import type { Session } from "./session";
import type {
	HostAgent,
	HostChoice,
	HostConnection,
	HostNewSession,
	HostProject,
	HostSession,
	ProjectOutcome,
	RequestFailure,
} from "jade-client";
import type { Accessor } from "nsh";

/** An agent, with the permission modes that a new session can start in, the default one first, when it says them. */
export type Agent = HostAgent & { modes?: HostChoice[] };

/** What a new session starts with. */
export type SessionStart = HostNewSession & {
	/** One of the `modes` of its agent. */
	mode?: string;
};

/** What came of asking for a new session, whose identifier is that of its host. */
export type StartOutcome =
	| { kind: "done"; session: Pick<HostSession, "identifier"> }
	| { kind: "failed"; failure: RequestFailure };

/**
 * What a person asks of a session, by the names of `jade-client`. Each resolves with what came of it, and what changed
 * comes through the accessors of the source.
 */
type SessionRequests = Pick<
	HostConnection,
	| "sendPrompt"
	| "cancelTurn"
	| "chooseOption"
	| "answerPermission"
	| "answerQuestion"
	| "settleSession"
	| "bringBackSession"
>;

/**
 * Where the sessions come from: the host of this computer in `host-source.ts`, or data that a test or
 * `verify-application` gives in `samples.ts`. The entry of the application picks one, and the screens know neither.
 */
export type SessionSource = SessionRequests & {
	/** Every session. Of those that changed at the same time, the order says nothing. */
	all: Accessor<Session[]>;

	/** Whether the sessions are there. Before that, an empty list does not mean that there are none. */
	isLoaded: Accessor<boolean>;

	/** Calls `listener` once the sessions are there, at once when they are. */
	whenLoaded: (listener: () => void) => void;

	/** The name of the host that a new session runs on. */
	hostName: Accessor<string>;

	/** The agents of the host with their models, whether they can start a session or not. */
	agents: Accessor<Agent[]>;

	projects: Accessor<HostProject[]>;

	/** Follows a session with its transcript, in the place of the last one. The one that it follows already goes on. */
	open: (session: string) => void;

	/** What a session holds, as far as it is there. Of one that is not open there is nothing. */
	opened: (session: string) => OpenHostSession;

	/** Starts a session, which has no message yet. */
	createSession: (start: SessionStart) => Promise<StartOutcome>;

	/** Lets the person pick a folder and adds it as a project. It gives nothing when they pick none. */
	newProject: () => Promise<ProjectOutcome | undefined>;

	/** The connection that the sessions come through, when they come from a host. */
	host?: HostLink;
};
