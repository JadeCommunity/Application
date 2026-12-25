// Icon of @jade/components names the family of this font, so the import only registers it.
import "@jade/icons/lucide.woff2";

import type { SystemNotifications } from "./notifications/system";
import type { SessionSource } from "./sessions/source";

import { appInfo, mount, Notifications } from "nsh";
import { Application as DesktopApplication, Window } from "nsh/desktop";
import { t } from "nsh/i18n";

import { Application } from "./application";
import { createBackground } from "./background";
import { WINDOW_BUTTONS_OFFSET } from "./components/molecules/panel-header/measures";
import { listenToLinks } from "./links/system";
import { createMailbox } from "./mailbox";
import { openPreferences } from "./preferences/state";
import { readSystemAppearance } from "./themes/system-appearance";
import { wasStartedByLogin } from "./tray/login";

/** The profile that a host serves until a person can make others (D-0036). */
const PROFILE = "Default";

type WindowOptions = {
	/** The copy in development, which says so at the top of the sidebar, so that nobody takes it for the stable one (D-0146). */
	isDevelopment?: boolean;

	/** What shows the notifications. A test gives its own. */
	notifications?: SystemNotifications;
};

/** Starts the application with the sessions of `source`: its tray, its notifications and its main window. */
export async function openWindow(
	source: SessionSource,
	{ isDevelopment = false, notifications = Notifications }: WindowOptions = {},
) {
	// The window has to open in the look and the language that the person chose, so it waits for them.
	const [preferences, drafts, startsInTray] = await Promise.all([
		openPreferences(PROFILE, readSystemAppearance),
		source.drafts.read(),
		wasStartedByLogin(),
	]);

	// NSH waits for both, at most 200 milliseconds. Nothing takes a notification away once the application ended.
	DesktopApplication.on("quit", async () => {
		await Promise.all([notifications.closeAll(), source.drafts.flush()]);
	});

	mount(() => {
		const { background, isWindowOpen, showWindow } = createBackground({
			sessions: source,
			preferences,
			system: notifications,
			startsInTray,
		});

		const links = createMailbox<string>();

		// A link opens the window too, when the application has only its tray.
		listenToLinks((link) => {
			showWindow();
			links.send(link);
		});

		return (
			<Window
				id="main"
				// Each copy of the application has a name of its own.
				title={appInfo().name ?? t("window.title")}
				titleBar={{ style: "hidden", controlsOffset: WINDOW_BUTTONS_OFFSET }}
				defaultSize={{ width: 1200, height: 780 }}
				// As in the application on Rune. With the sidebar at its widest, the panel keeps 311 points.
				minSize={{ width: 720, height: 480 }}
				restoreBounds
				open={isWindowOpen()}
			>
				<Application
					copyName={isDevelopment ? t("window.development") : undefined}
					sessions={source}
					drafts={drafts}
					preferences={preferences}
					listenToLinks={links.listen}
					background={background}
				/>
			</Window>
		);
	});
}
