import type { SessionView } from "../views/registry";
import type { SessionPanel } from "./panels";
import type { Accessor } from "nsh";

import { batch, signal } from "nsh";

import { createPanels } from "./panels";

/** The composer of the new session that a session comes from. */
export type StartedFrom = {
	/** What NSH knows that composer by. */
	composer: string;

	/** How high its field was, in points. */
	fieldHeight: number;
};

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
	 * Opens the session that the new one in front became with its first message. Its composer comes from where the new
	 * session had it.
	 */
	startSession: (identifier: string, from: StartedFrom) => void;

	/** Where the composer of what is open came from. Nothing else that opens has a motion, and it came from nowhere. */
	startedFrom: Accessor<StartedFrom | undefined>;

	/** Whether the composer of what is open takes the focus as it shows. */
	focusesComposer: Accessor<boolean>;

	/** Whether the session that the person has not started yet is open, in front of the other. */
	newSession: Accessor<boolean>;

	/** With `focusComposer`, the next key is for its composer, as in `openSession`. */
	openNewSession: (focusComposer?: boolean) => void;

	/** Whether a session was open before the new one in front, to go back to. */
	hasSessionBehind: Accessor<boolean>;

	/** Goes back to the session that was open before the new one. `focusComposer` is as in `openSession`. */
	closeNewSession: (focusComposer?: boolean) => void;

	/**
	 * Whether the window of a desktop shows its sidebar. The column in front on a phone is another fact, and gets its own
	 * value here with the layout that reads it.
	 */
	sidebarOpen: Accessor<boolean>;

	setSidebarOpen: (open: boolean) => void;

	/** Whether the list shows the settled sessions. Each start of the application folds them again (D-0069). */
	settledOpen: Accessor<boolean>;

	setSettledOpen: (open: boolean) => void;

	settingsOpen: Accessor<boolean>;

	/** The identifier of the page of the settings, which stays while they close. Without one, they open at their start. */
	settingsPage: Accessor<string | undefined>;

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
};

/** A navigation with no open session, the sidebar open and every panel closed. */
export function createNavigation({ views = () => [], narrow = () => false }: NavigationOptions = {}): Navigation {
	// Both change with each opening, also of what is open already, so that the list brings its row in sight again.
	const chosenSession = signal<string | undefined>(undefined, { equals: false });
	const newSession = signal(false, { equals: false });
	const focusesComposer = signal(false);
	const startedFrom = signal<StartedFrom>();
	const sidebarOpen = signal(true);
	const settledOpen = signal(false);

	// It changes with each opening, also of what is open already, so that their window comes to the front again.
	const settingsOpen = signal(false, { equals: false });
	const settingsPage = signal<string>();
	const panels = createPanels();

	const session = () => (newSession() ? undefined : chosenSession());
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

	const show = (identifier: string, focusComposer: boolean, from?: StartedFrom) => {
		batch(() => {
			focusesComposer.set(focusComposer);
			startedFrom.set(from);
			chosenSession.set(identifier);
			newSession.set(false);
		});
	};

	return {
		session,
		openSession: (identifier, focusComposer = false) => show(identifier, focusComposer),
		startSession: (identifier, from) => show(identifier, true, from),
		startedFrom,
		focusesComposer,
		newSession,
		openNewSession: (focusComposer = false) => {
			batch(() => {
				focusesComposer.set(focusComposer);
				startedFrom.set(undefined);
				newSession.set(true);
			});
		},
		hasSessionBehind: () => chosenSession() !== undefined,
		closeNewSession: (focusComposer = false) => {
			batch(() => {
				focusesComposer.set(focusComposer);
				startedFrom.set(undefined);
				newSession.set(false);
			});
		},
		settingsOpen,
		settingsPage,
		openSettings: (page) => {
			batch(() => {
				if (page !== undefined || !settingsOpen()) settingsPage.set(page);

				settingsOpen.set(true);
			});
		},
		showSettingsPage: (page) => settingsPage.set(page),
		closeSettings: () => settingsOpen.set(false),
		sidebarOpen: () => sidebarOpen() && shows("sidebar"),
		setSidebarOpen: (open) => {
			batch(() => {
				if (open) front.set("sidebar");

				sidebarOpen.set(open);
			});
		},
		settledOpen,
		setSettledOpen: (open) => settledOpen.set(open),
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
