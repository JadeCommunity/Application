import type { Accessor } from "nsh";

import { batch, signal } from "nsh";

/** Where the person is in the application. The layouts of a desktop and of a phone read the same one. */
export type Navigation = {
	/** The identifier of the open session. There may be none: a phone starts at the list. */
	session: Accessor<string | undefined>;

	/**
	 * Opens a session. A row, a notification and a link all open one through this. With `focusComposer`, the next key is
	 * for its composer. A link never asks for it, because it can come while the person types elsewhere.
	 */
	openSession: (identifier: string, focusComposer?: boolean) => void;

	/** Whether the composer of the open session takes the focus as it shows. */
	focusesComposer: Accessor<boolean>;

	/** Whether the session that the person has not started yet is open, in front of the other. */
	newSession: Accessor<boolean>;

	openNewSession: () => void;

	/** Goes back to the session that was open before the new one. */
	closeNewSession: () => void;

	/**
	 * Whether a wide window shows its sidebar. The column in front on a phone is another fact, and gets its own value here
	 * with the layout that reads it.
	 */
	sidebarOpen: Accessor<boolean>;

	setSidebarOpen: (open: boolean) => void;
};

/** A navigation with no open session, and with the sidebar open. */
export function createNavigation(): Navigation {
	const session = signal<string>();
	const focusesComposer = signal(false);
	const newSession = signal(false);
	const sidebarOpen = signal(true);

	return {
		session: () => (newSession() ? undefined : session()),
		openSession: (identifier, focusComposer = false) => {
			batch(() => {
				focusesComposer.set(focusComposer);
				session.set(identifier);
				newSession.set(false);
			});
		},
		focusesComposer,
		newSession,
		openNewSession: () => newSession.set(true),
		closeNewSession: () => newSession.set(false),
		sidebarOpen,
		setSidebarOpen: (open) => sidebarOpen.set(open),
	};
}
