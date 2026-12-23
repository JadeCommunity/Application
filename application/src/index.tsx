// Icon of @jade/components names the family of this font, so the import only registers it.
import "@jade/icons/lucide.woff2";

import { mount } from "nsh";
import { Window } from "nsh/desktop";
import { t } from "nsh/i18n";

import { Application } from "./application";
import { WINDOW_BUTTONS_OFFSET } from "./components/molecules/panel-header/measures";
import { listenToLinks } from "./links/system";
import { openPreferences } from "./preferences/state";
import { profile, sessions } from "./sessions/fixtures";
import { readSystemAppearance } from "./themes/system-appearance";

// The window has to open in the look and the language that the person chose, so it waits for them.
const preferences = await openPreferences(profile, readSystemAppearance);

mount(() => (
	<Window
		id="main"
		title={t("window.title")}
		titleBar={{ style: "hidden", controlsOffset: WINDOW_BUTTONS_OFFSET }}
		defaultSize={{ width: 1200, height: 780 }}
		// As in the application on Rune. With the sidebar at its widest, the panel keeps 311 points.
		minSize={{ width: 720, height: 480 }}
		restoreBounds
	>
		<Application profile={profile} sessions={sessions} preferences={preferences} listenToLinks={listenToLinks} />
	</Window>
));
