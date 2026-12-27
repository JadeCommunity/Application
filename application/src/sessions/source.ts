import type { ChangesSource } from "../changes/source";
import type { HostLink } from "../host/link";
import type { PluginSource } from "../plugins/source";
import type { DraftStore } from "./draft-store";
import type { OpenHostSession } from "./host-open-session";
import type { Session } from "./session";
import type { StartedSessions } from "./started";
import type {
	Agent,
	HostConnection,
	Session as HostSession,
	Project,
	ProjectOutcome,
	RequestFailure,
	RequestOutcome,
	SessionCreateParameters,
} from "jade-client";
import type { Accessor } from "nsh";

/** What came of asking for a new session, whose identifier is that of its host. */
export type StartOutcome =
	| { kind: "done"; session: Pick<HostSession, "identifier"> }
	| { kind: "failed"; failure: RequestFailure };

/**
 * What a person asks of a session and of the agents, by the names of `jade-client`. Each resolves with what came of it, and what changed
 * comes through the accessors of the source.
 */
type SessionRequests = Pick<
	HostConnection,
	| "summarizeSession"
	| "sendPrompt"
	| "cancelTurn"
	| "cancelStarted"
	| "editQueuedPrompt"
	| "removeQueuedPrompt"
	| "moveQueuedPrompt"
	| "sendQueuedPrompt"
	| "continueQueue"
	| "chooseOption"
	| "answerPermission"
	| "answerQuestion"
	| "settleSession"
	| "bringBackSession"
	| "renameProject"
	| "chooseProjectIcon"
	| "chooseProjectColor"
	| "removeProject"
	| "refreshAgents"
	| "addImage"
	| "addImageFiles"
	| "fitImages"
	| "forgetImages"
	| "readImage"
	| "copyImage"
	| "searchSessionFiles"
	| "searchProjectFiles"
>;

/** The files that the person picked in a dialog, or why that did not open. */
export type PickedFiles = { kind: "picked"; files: readonly string[] } | { kind: "failed"; failure: RequestFailure };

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

	/**
	 * Calls `listener` each time that the host said that sessions are gone, the first time once the list is there. A host
	 * that is away says nothing.
	 */
	onGone: (listener: (isGone: (session: string) => boolean) => void) => void;

	/** Where what the person did not send stays, on this device. */
	drafts: DraftStore;

	/** The name of the host that a new session runs on. */
	hostName: Accessor<string>;

	/** The agents of the host with their models, whether they can start a session or not. */
	agents: Accessor<Agent[]>;

	/** Whether the agents are there. Before that, an empty list does not mean that the host has none. */
	areAgentsLoaded: Accessor<boolean>;

	/** The plugins of the host, with their settings. */
	plugins: PluginSource;

	projects: Accessor<Project[]>;

	/** What plugins say about what the sessions changed. */
	changes: ChangesSource;

	/** Follows a session with its transcript, in the place of the last one. The one that it follows already goes on. */
	open: (session: string) => void;

	/** What a session holds, as far as it is there. Of one that is not open there is nothing. */
	opened: (session: string) => OpenHostSession;

	/** What the sessions do that a session started itself. Of one that is not open there is nothing. */
	started: (session: string) => StartedSessions;

	/** Starts a session, which has no message yet. */
	createSession: (start: SessionCreateParameters) => Promise<StartOutcome>;

	/** Lets the person pick a folder and adds it as a project. It gives nothing when they pick none. */
	newProject: () => Promise<ProjectOutcome | undefined>;

	/** Lets the person pick images. A person who closes the dialog picks none. */
	pickImages: () => Promise<PickedFiles>;

	/** Lets the person choose where to save an image that shows, which its file names. The dialog suggests `name`. */
	saveImage: (image: string, name: string) => Promise<RequestOutcome>;

	/** The connection that the sessions come through, when they come from a host. */
	host?: HostLink;
};
