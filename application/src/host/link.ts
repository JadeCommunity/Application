import type { HostConnection, HostState } from "jade-client";
import type { Accessor } from "nsh";

import { cleanup, signal } from "nsh";

/** How long the application looks for its host before it says so, so that a short loss does not blink (D-0140). */
const NOTICE_DELAY_MILLISECONDS = 2000;

/** The connection to the host, as the screens show it. */
export type HostLink = {
	state: Accessor<HostState>;

	/** What to tell the person about the connection, or nothing while all is well or a loss is still short. */
	notice: Accessor<HostState | undefined>;

	/** Looks for the host again, after it did not start or spoke a version that is not supported. Otherwise nothing happens. */
	tryAgain: () => void;

	openLog: () => void;
};

export function createHostLink(connection: HostConnection): HostLink {
	const state = signal<HostState>({ kind: "connecting" });
	const notice = signal<HostState>();
	let timer: ReturnType<typeof setTimeout> | undefined;

	connection.onState((next) => {
		clearTimeout(timer);
		state.set(next);

		// What it said before stays until then, so that a new try that fails at once does not blink either.
		if (next.kind === "connecting" || next.kind === "reconnecting") {
			timer = setTimeout(() => notice.set(next), NOTICE_DELAY_MILLISECONDS);

			return;
		}

		notice.set(next.kind === "connected" ? undefined : next);
	});

	cleanup(() => clearTimeout(timer));

	return {
		state,
		notice,
		tryAgain: () => void connection.tryAgain(),
		openLog: () => void connection.openLog(),
	};
}
