import type { NotificationAccess, SystemNotifications } from "./notifications/system";
import type { PreferencesState } from "./preferences/state";
import type { SessionSource } from "./sessions/source";
import type { Accessor } from "nsh";

import { lifecycle, platform, signal } from "nsh";
import { Application, focusedWindow, Window } from "nsh/desktop";

import { createMailbox } from "./mailbox";
import { createNotifier } from "./notifications/notifier";
import { createAccess } from "./notifications/system";
import { showTray } from "./tray/tray";

/** The windows are covered, or the screen is locked or asleep, so a window with the keyboard has nobody in front of it. */
const isOutOfSight = () => lifecycle() === "background";

/** What goes on without the window, as the window sees it. */
export type Background = {
	/** Calls `open` with each session that the person opens from a notification or from the tray. */
	listenToSessions: (open: (session: string) => void) => void;

	/** The person has a session in front of them. */
	see: (session: string) => void;

	/** Whether the system lets notifications show. */
	access: NotificationAccess;
};

type BackgroundOptions = {
	sessions: SessionSource;
	preferences: PreferencesState;
	system: SystemNotifications;

	/** Whether the application starts in the tray alone, without its window. */
	startsInTray: boolean;
};

/**
 * What the application does with its window closed (D-0051): it stays in the tray and tells the person about the sessions.
 * Call it in the root, because what belongs to a window ends with it.
 */
export function createBackground({ sessions, preferences, system, startsInTray }: BackgroundOptions) {
	const isWindowOpen = signal(!startsInTray);
	const openings = createMailbox<string>();
	const access = createAccess(system);

	/** Brings the window to the front, wherever it is. The first time makes it. */
	const showWindow = () => {
		isWindowOpen.set(true);
		Window.get("main")?.focus();
	};

	const open = (session?: string) => {
		showWindow();

		if (session !== undefined) openings.send(session);
	};

	const notifier = createNotifier({
		sessions,
		preferences: () => preferences.preferences().notifications,
		system,
		access,
		// Phones wait for notifications of their own (D-0063), so nothing notifies there.
		isFocused: () => !platform.desktop || (focusedWindow() !== null && !isOutOfSight()),
		onPress: open,
	});

	showTray(sessions, open);

	// A press of the icon in the Dock. The settings stay in front while the window is there.
	if (platform.desktop)
		Application.on("reopen", () => {
			if (Window.get("main")?.state()?.visible !== true) showWindow();
		});

	const background: Background = { listenToSessions: openings.listen, see: notifier.see, access };

	return { background, isWindowOpen: isWindowOpen as Accessor<boolean>, showWindow };
}
