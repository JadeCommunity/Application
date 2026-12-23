import type { HostConnection } from "jade-client";

import { Host } from "jade-client";

/** Claims the host of this computer for the application. Without one, the connection says why and never changes. */
export async function openHost(): Promise<HostConnection> {
	try {
		return await Host.claim();
	} catch (error) {
		return createLostConnection(error instanceof Error ? error.message : String(error));
	}
}

function createLostConnection(reason: string): HostConnection {
	const stop = () => {};
	const nothing = () => Promise.resolve();

	return {
		onState: (listener) => {
			listener({ kind: "notStarted", reason });

			return stop;
		},
		onProjects: () => stop,
		onSessions: () => stop,
		settleSession: nothing,
		tryAgain: nothing,
		openLog: nothing,
	};
}
