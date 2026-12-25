// Icon of @jade/components names the family of this font, so the import only registers it.
import "@jade/icons/lucide.woff2";

import type { SessionSource } from "./sessions/source";

import { appInfo, mount } from "nsh";
import { Application as DesktopApplication, Window } from "nsh/desktop";
import { t } from "nsh/i18n";

import { Application } from "./application";
import { WINDOW_BUTTONS_OFFSET } from "./components/molecules/panel-header/measures";
import { listenToLinks } from "./links/system";
import { openPreferences } from "./preferences/state";
import { readSystemAppearance } from "./themes/system-appearance";

/** The profile that a host serves until a person can make others (D-0036). */
const PROFILE = "Default";

type WindowOptions = {
	/** The copy in development, which says so in the place of the profile, so that nobody takes it for the stable one (D-0146). */
	isDevelopment?: boolean;
};

/** Opens the main window with the sessions of `source`. */
export async function openWindow(source: SessionSource, { isDevelopment = false }: WindowOptions = {}) {
	// The window has to open in the look and the language that the person chose, so it waits for them.
	const [preferences, drafts] = await Promise.all([
		openPreferences(PROFILE, readSystemAppearance),
		source.drafts.read(),
	]);

	// NSH waits for it, at most 200 milliseconds.
	DesktopApplication.on("quit", () => source.drafts.flush());

	mount(() => (
		<Window
			id="main"
			// Each copy of the application has a name of its own.
			title={appInfo().name ?? t("window.title")}
			titleBar={{ style: "hidden", controlsOffset: WINDOW_BUTTONS_OFFSET }}
			defaultSize={{ width: 1200, height: 780 }}
			// As in the application on Rune. With the sidebar at its widest, the panel keeps 311 points.
			minSize={{ width: 720, height: 480 }}
			restoreBounds
		>
			<Application
				profile={isDevelopment ? t("window.development") : PROFILE}
				sessions={source}
				drafts={drafts}
				preferences={preferences}
				listenToLinks={listenToLinks}
			/>
		</Window>
	));
}
