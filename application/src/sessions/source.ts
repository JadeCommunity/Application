import type { HostLink } from "../host/link";
import type { ControlSource, SessionStart } from "./control-source";
import type { Session } from "./session";
import type { Accessor } from "nsh";

/**
 * Where the sessions come from: the host of this computer in `host-source.ts`, or data that a test or
 * `verify-application` gives in `samples.ts`. The entry of the application picks one, and the screens know neither.
 */
export type SessionSource = {
	/** Every session. Of those that changed at the same time, the order says nothing. */
	all: Accessor<Session[]>;

	/** Whether the sessions are there. Before that, an empty list does not mean that there are none. */
	isLoaded: Accessor<boolean>;

	/** Calls `listener` once the sessions are there, at once when they are. */
	whenLoaded: (listener: () => void) => void;

	/** Whether the messages of the sessions show, and a new one can be sent. Those of a host come with T-0126. */
	hasMessages: boolean;

	/** Adds the person's message to the transcript of a session, which starts a turn. A settled one is active again. */
	send: (identifier: string, text: string) => void;

	/** Starts a session with the person's first message. */
	start: (identifier: string, start: SessionStart, text: string) => void;

	/** The name of the host that a new session runs on. */
	hostName: Accessor<string>;

	/** What the person can choose and answer. A host has none until T-0126, and the composer then shows no control. */
	controls?: ControlSource;

	/** Puts an active session out of the way, as `session/settle` of a host does. */
	settle: (identifier: string) => void;

	/** Makes a settled session active again, as `session/bring_back` of a host does. */
	bringBack: (identifier: string) => void;

	/** The connection that the sessions come through, when they come from a host. */
	host?: HostLink;
};
