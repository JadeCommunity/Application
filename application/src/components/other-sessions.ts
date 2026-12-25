import type { Session } from "../sessions/session";

import { context } from "nsh";

/** The sessions besides the open one, for what names one of them and opens it with a press. */
export type OtherSessions = {
	/** There is none for a session that was deleted. */
	find: (identifier: string) => Session | undefined;

	open: (identifier: string) => void;
};

/** Without an application around it, as in a test of one part, there are no others. */
export const OtherSessionsContext = context<OtherSessions>({ find: () => undefined, open: () => {} });
