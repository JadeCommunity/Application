// Icon of @jade/components names the family of this font, so the import only registers it.
import "@jade/icons/lucide.woff2";

import { mount } from "nsh";
import { Window } from "nsh/desktop";

import { Application } from "../src/application";
import { WINDOW_BUTTONS_OFFSET } from "../src/components/molecules/panel-header/measures";
import { listenToLinks } from "../src/links/system";
import { openPreferences } from "../src/preferences/state";
import { createSamples } from "../src/sessions/samples";

const preferences = await openPreferences("Default");

// The application of a profile that has no session yet, so that none is open.
mount(() => (
	<Window id="main" title="Jade" titleBar={{ style: "hidden", controlsOffset: WINDOW_BUTTONS_OFFSET }}>
		<Application
			profile="Default"
			sessions={createSamples([])}
			preferences={preferences}
			listenToLinks={listenToLinks}
		/>
	</Window>
));
