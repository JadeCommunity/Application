import "@jade/icons/lucide.woff2";

import type { Project } from "../../src/sessions/control-source";

import { host, mount } from "nsh";
import { Window } from "nsh/desktop";

import { Application } from "../../src/application";
import { WINDOW_BUTTONS_OFFSET } from "../../src/components/molecules/panel-header/measures";
import { listenToLinks } from "../../src/links/system";
import { openPreferences } from "../../src/preferences/state";
import { newProjects, sessions } from "../../src/sessions/fixtures";
import { createSamples } from "../../src/sessions/samples";

const preferences = await openPreferences("Default");

const names = ["Application", "Host", "Plugins", "Documentation"];

const projects: Project[] = names.map((name) => ({
	identifier: name,
	name,
	folder: `/Users/person/Developer/${name}`,
	folderExists: true,
}));

const gone: Project = {
	identifier: "gone",
	name: "Prototype",
	folder: "/Users/person/Developer/Prototype",
	folderExists: false,
};

const samples = createSamples(sessions, { projects: [...projects, gone], newProjects });

// The test plays the host: it can stop taking what the person asks for.
host.on<boolean>("failing", samples.controls.setFailing);

mount(() => (
	<Window
		id="main"
		title="Jade"
		titleBar={{ style: "hidden", controlsOffset: WINDOW_BUTTONS_OFFSET }}
		defaultSize={{ width: 1200, height: 780 }}
		minSize={{ width: 720, height: 480 }}
	>
		<Application profile="Default" sessions={samples} preferences={preferences} listenToLinks={listenToLinks} />
	</Window>
));
