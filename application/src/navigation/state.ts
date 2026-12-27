import type { SessionView } from "../views/registry";
import type { Folds } from "./folds";
import type { SessionPanel } from "./panels";
import type { Accessor } from "nsh";

import { batch, signal } from "nsh";

import { createFolds } from "./folds";
import { createPanels } from "./panels";

/** Where the person is in the application. The layouts of a desktop and of a phone read the same one. */
export type Navigation = {
	/** The identifier of the open session. There may be none: a phone starts at the list. */
	session: Accessor<string | undefined>;

	/**
	 * Opens a session. A row, a notification and a link all open one through this. With `focusComposer`, the next key is for
	 * its composer. A link never asks for it, because it can come while the person types elsewhere.
	 */
	openSession: (identifier: string, focusComposer?: boolean) => void;

	/**
	 * Opens the session that the new one in front became with its first message. Its composer comes from where that one,
	 * `newSession`, had it.
	 */
	startSession: (identifier: string, newSession: string) => void;

	/** The new session that what is open was. Nothing else that opens has a motion, and it was none. */
	startedFrom: Accessor<string | undefined>;

	/** Whether the composer of what is open takes the focus as it shows. */
	focusesComposer: Accessor<boolean>;

	/** The identifier of the new session that is open in front of the other, if one is. */
	newSession: Accessor<string | undefined>;

	/** Opens a session that has not started. With `focusComposer`, the next key is for its composer, as in `openSession`. */
	openNewSession: (identifier: string, focusComposer?: boolean) => void;

	/** The identifier of the session that was open before the new one in front, to go back to. */
	sessionBehind: Accessor<string | undefined>;

	/** Leaves the open session, which is gone, with none in its place. A new one in front of it stays. */
	closeSession: () => void;

	/** Goes back to the session that was open before the new one. `focusComposer` is as in `openSession`. */
	closeNewSession: (focusComposer?: boolean) => void;

	/** Whether the window shows its sidebar beside the open session. */
	sidebarOpen: Accessor<boolean>;

	setSidebarOpen: (open: boolean) => void;

	/**
	 * Whether what is open is in front of the list, where only one of both shows, as on a phone. Each opening brings it
	 * there, and the way back of the system takes it away. The session stays open behind the list.
	 */
	sessionInFront: Accessor<boolean>;

	setSessionInFront: (inFront: boolean) => void;

	/** Whether the list shows the settled sessions. Each start of the application folds them again (D-0069). */
	settledOpen: Accessor<boolean>;

	setSettledOpen: (open: boolean) => void;

	/** Which sessions of the list show those under them. */
	folds: Folds;

	settingsOpen: Accessor<boolean>;

	/** The identifier of the page of the settings, which stays while they close. Without one, they open at their start. */
	settingsPage: Accessor<string | undefined>;

	/**
	 * Calls `listener` with each page that the settings go to, until the function that it returns is called. It is for the
	 * stack of a phone, which keeps its own pages, and for the history of a desktop.
	 */
	onSettingsPage: (listener: (page: string | undefined) => void) => () => void;

	/** Opens the settings at a page. Open ones come to the front, and without a page they stay where the person is. */
	openSettings: (page?: string) => void;

	/** Changes the page of the settings. Without one a phone goes back to their list. */
	showSettingsPage: (page?: string) => void;

	closeSettings: () => void;

	/** The panels of the sessions that opened one. The views in them stay drawn, whichever session is open. */
	panels: Accessor<SessionPanel[]>;

	/**
	 * The panel of the open session. There is none without a session, or without a tab in it and a view to open. The tabs of
	 * a view that goes away stay, also when no other view is left.
	 */
	panel: Accessor<SessionPanel | undefined>;

	/** Whether the window shows that panel. */
	panelOpen: Accessor<boolean>;

	/** Opens or closes that panel. A panel without tabs opens its view with it when there is only one to choose. */
	setPanelOpen: (open: boolean) => void;

	/** Opens a view in a new tab of that panel, in front of the others, and the panel with it. */
	openView: (view: SessionView) => void;

	selectTab: (tab: string) => void;

	/** Closes a tab. The one after it comes to the front, or the last one. Without tabs left the panel closes. */
	closeTab: (tab: string) => void;
};

type NavigationOptions = {
	/** The views that a panel can open. */
	views?: Accessor<readonly SessionView[]>;

	/** Whether the window has room for only one of the sidebar and the panel. */
	narrow?: Accessor<boolean>;

	/** Something opened, also what was open already: a session, or a new one in front of it. */
	onOpen?: (session: string | undefined, newSession: string | undefined) => void;
};

/** A navigation with no open session, the sidebar open and every panel closed. */
export function createNavigation({
	views = () => [],
	narrow = () => false,
	onOpen = () => {},
}: NavigationOptions = {}): Navigation {
	// Both change with each opening, also of what is open already, so that the list brings its row in sight again.
	const chosenSession = signal<string | undefined>(undefined, { equals: false });
	const newSession = signal<string | undefined>(undefined, { equals: false });
	const focusesComposer = signal(false);
	const startedFrom = signal<string>();
	const sidebarOpen = signal(true);
	const sessionInFront = signal(false);
	const settledOpen = signal(false);

	// It changes with each opening, also of what is open already, so that their window comes to the front again.
	const settingsOpen = signal(false, { equals: false });
	const settingsPage = signal<string>();
	const settingsPageListeners = new Set<(page: string | undefined) => void>();

	const showSettingsPage = (page: string | undefined) => {
		// Whoever draws the page finds what the listeners keep of it.
		batch(() => {
			settingsPage.set(page);

			for (const listener of settingsPageListeners) listener(page);
		});
	};

	const panels = createPanels();
	const folds = createFolds();

	const session = () => (newSession() === undefined ? chosenSession() : undefined);
	const panel = () => {
		const identifier = session();

		if (identifier === undefined) return undefined;

		const found = panels.find(identifier);

		return views().length === 0 && found.tabs.length === 0 ? undefined : found;
	};

	// Both sides can be open in a window without the room for them. The one that opened last shows then, and the other
	// comes back when that one closes or the window grows.
	const front = signal<"sidebar" | "panel">("panel");
	const shows = (side: "sidebar" | "panel") =>
		front() === side || !narrow() || !sidebarOpen() || panel()?.open !== true;

	const change = (action: (session: string) => void) => {
		const identifier = session();

		if (identifier !== undefined) action(identifier);
	};

	const openView = (view: SessionView) => {
		batch(() => {
			front.set("panel");
			change((identifier) => panels.openView(identifier, view));
		});
	};

	/** Opens a new session in front, or without one the session behind it. */
	const show = (inFront: string | undefined, focusComposer: boolean, from?: string) => {
		focusesComposer.set(focusComposer);
		startedFrom.set(from);
		newSession.set(inFront);
		sessionInFront.set((inFront ?? session()) !== undefined);
		onOpen(session(), inFront);
	};

	const openSession = (identifier: string, focusComposer: boolean, from?: string) => {
		batch(() => {
			chosenSession.set(identifier);
			show(undefined, focusComposer, from);
		});
	};

	return {
		session,
		openSession: (identifier, focusComposer = false) => openSession(identifier, focusComposer),
		startSession: (identifier, from) => openSession(identifier, true, from),
		startedFrom,
		focusesComposer,
		newSession,
		openNewSession: (identifier, focusComposer = false) => batch(() => show(identifier, focusComposer)),
		sessionBehind: chosenSession,
		closeSession: () => {
			batch(() => {
				chosenSession.set(undefined);

				if (newSession() === undefined) sessionInFront.set(false);
			});
		},
		closeNewSession: (focusComposer = false) => batch(() => show(undefined, focusComposer)),
		settingsOpen,
		settingsPage,
		openSettings: (page) => {
			batch(() => {
				if (page !== undefined || !settingsOpen()) showSettingsPage(page);

				settingsOpen.set(true);
			});
		},
		showSettingsPage,
		onSettingsPage: (listener) => {
			settingsPageListeners.add(listener);

			return () => settingsPageListeners.delete(listener);
		},
		closeSettings: () => settingsOpen.set(false),
		sidebarOpen: () => sidebarOpen() && shows("sidebar"),
		setSidebarOpen: (open) => {
			batch(() => {
				if (open) front.set("sidebar");

				sidebarOpen.set(open);
			});
		},
		sessionInFront,
		setSessionInFront: (inFront) => sessionInFront.set(inFront),
		settledOpen,
		setSettledOpen: (open) => settledOpen.set(open),
		folds,
		panels: panels.all,
		panel,
		panelOpen: () => panel()?.open === true && shows("panel"),
		setPanelOpen: (open) => {
			const [view, ...others] = views();

			if (open && view && others.length === 0 && panel()?.tabs.length === 0) return openView(view);

			batch(() => {
				if (open) front.set("panel");

				change((identifier) => panels.setOpen(identifier, open));
			});
		},
		openView,
		selectTab: (tab) => change((identifier) => panels.selectTab(identifier, tab)),
		closeTab: (tab) => change((identifier) => panels.closeTab(identifier, tab)),
	};
}
