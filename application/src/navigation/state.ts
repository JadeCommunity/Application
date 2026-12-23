import type { Accessor } from "nsh";

import { signal } from "nsh";

/** Where the person is in the application. The layouts of a desktop and of a phone read the same one. */
export type Navigation = {
	/** The identifier of the open session. There may be none: a phone starts at the list. */
	session: Accessor<string | undefined>;

	/** Opens a session. A row, a notification and a link all open one through this. */
	openSession: (identifier: string) => void;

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
	const sidebarOpen = signal(true);

	return {
		session,
		openSession: (identifier) => session.set(identifier),
		sidebarOpen,
		setSidebarOpen: (open) => sidebarOpen.set(open),
	};
}
