import type { NotificationAccess, SystemNotifications } from "./notifications/system";
import type { PreferencesState } from "./preferences/state";
import type { SessionSource } from "./sessions/source";

import { lifecycle, platform } from "nsh";
import { Application, focusedWindow, Window } from "nsh/desktop";

import { createMailbox } from "./mailbox";
import { createNotifier } from "./notifications/notifier";
import { createAccess } from "./notifications/system";

/** The windows are covered, or the screen is locked or asleep, so a window with the keyboard has nobody in front of it. */
const isOutOfSight = () => lifecycle() === "background";

/** What goes on without the window, as the window sees it. */
export type Background = {
	/** Calls `open` with each session that the person opens from a notification. */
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
};

/**
 * What the application does with its window closed (D-0159): it stays in the Dock and tells the person about the sessions.
 * Call it in the root, because what belongs to a window ends with it.
 */
export function createBackground({ sessions, preferences, system }: BackgroundOptions) {
	const openings = createMailbox<string>();
	const access = createAccess(system);

	/** Brings the window to the front, wherever it is. */
	const showWindow = () => Window.get("main")?.focus();

	const notifier = createNotifier({
		sessions,
		preferences: () => preferences.preferences().notifications,
		system,
		access,
		// Phones wait for notifications of their own (D-0063), so nothing notifies there.
		isFocused: () => !platform.desktop || (focusedWindow() !== null && !isOutOfSight()),
		onPress: (session) => {
			showWindow();

			if (session !== undefined) openings.send(session);
		},
	});

	// A press of the icon in the Dock. The settings stay in front while the window is there.
	if (platform.desktop)
		Application.on("reopen", () => {
			if (Window.get("main")?.state()?.visible !== true) showWindow();
		});

	const background: Background = { listenToSessions: openings.listen, see: notifier.see, access };

	return { background, showWindow };
}
