import { mount } from "nsh";
import { Window } from "nsh/desktop";

import { Application } from "../src/application";
import { listenToLinks } from "../src/links/system";
import { openPreferences } from "../src/preferences/state";

const preferences = await openPreferences("Default");

// The application of a profile that has no session yet, so that none is open.
mount(() => (
	<Window id="main" title="Jade" titleBar={{ style: "hidden" }}>
		<Application profile="Default" sessions={[]} preferences={preferences} listenToLinks={listenToLinks} />
	</Window>
));
