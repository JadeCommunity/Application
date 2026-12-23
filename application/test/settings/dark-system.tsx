// oxlint-disable-next-line import/no-unassigned-import -- The import only registers the font that Icon names.
import "@jade/icons/lucide.woff2";

import { mount } from "nsh";
import { Window } from "nsh/desktop";

import { Application } from "../../src/application";
import { openPreferences } from "../../src/preferences/state";
import { profile, sessions } from "../../src/sessions/fixtures";

// A system that is dark, whatever NSH takes it for. After a reload in the light appearance NSH takes a dark one for light.
const preferences = await openPreferences(profile, async () => "dark");

mount(() => (
	<Window id="main" title="Dark system" defaultSize={{ width: 1200, height: 780 }}>
		<Application profile={profile} sessions={sessions} preferences={preferences} listenToLinks={() => {}} />
	</Window>
));
