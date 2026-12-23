// Icon of @jade/components names the family of this font, so the import only registers it.
import "@jade/icons/lucide.woff2";

import { mount } from "nsh";
import { Window } from "nsh/desktop";
import { t } from "nsh/i18n";

import { Application } from "./application";
import { listenToLinks } from "./links/system";
import { profile, sessions } from "./sessions/fixtures";
import { applyTheme } from "./themes/apply";
import { defaultThemes } from "./themes/theme";

// application/theme.json can be older than the default themes until the next build, so the window takes its look here.
for (const theme of Object.values(defaultThemes)) applyTheme(theme);

mount(() => (
	<Window
		id="main"
		title={t("window.title")}
		// The close button's top left corner, where the application on Rune put it (D-0109). The buttons' middle is then
		// 26 points from the top, on the line of the panel's top row, and the title bar is as high again below them.
		titleBar={{ style: "hidden", controlsOffset: { x: 16, y: 19 } }}
		defaultSize={{ width: 1200, height: 780 }}
		// As in the application on Rune. With the sidebar at its widest, the panel keeps 311 points.
		minSize={{ width: 720, height: 480 }}
	>
		<Application profile={profile} sessions={sessions} listenToLinks={listenToLinks} />
	</Window>
));
