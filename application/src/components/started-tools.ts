import type { Folds } from "../navigation/folds";
import type { Families } from "../sessions/family";
import type { SessionRequests } from "../sessions/requests";
import type { StartedSessions } from "../sessions/started";
import type { Cost } from "jade-client";
import type { Accessor } from "nsh";

import { context } from "nsh";

import { NOTHING_STARTED } from "../sessions/started";

/** What the panel of the sessions reads of them, and what the person does there. A view gets only its own session. */
export type StartedTools = {
	families: Accessor<Families>;

	/** What those do that a session started itself. */
	started: (session: string) => StartedSessions;

	/** How many come from a session, at every level. */
	count: (session: string) => number;

	/** What a session itself cost. */
	costOf: (session: string) => Cost | undefined;

	requestsOf: (session: string) => SessionRequests;

	/** Whether the finished ones under a session show, which the list has too. */
	folds: Pick<Folds, "showsFinished" | "setShowsFinished">;

	/** Opens a session in the place of the one that it is under, with its own sessions in the panel. */
	open: (session: string) => void;

	/** Ends the turn of a session. */
	stop: (session: string) => void;
};

/** Without an application around it nothing started anything. */
export const StartedToolsContext = context<StartedTools>({
	families: () => ({ under: new Map(), parents: new Map() }),
	started: () => NOTHING_STARTED,
	count: () => 0,
	costOf: () => undefined,
	requestsOf: () => {
		throw new Error("No session waits here.");
	},
	folds: { showsFinished: () => false, setShowsFinished: () => {} },
	open: () => {},
	stop: () => {},
});
