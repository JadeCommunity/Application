// Icon of @jade/components names the family of this font, so the import only registers it.
import "@jade/icons/lucide.woff2";

import type { Way } from "../../src/components/family/context";
import type { StateName } from "./stages";

import { cleanup, host, mount, View } from "nsh";
import { Window } from "nsh/desktop";

import { Application } from "../../src/application";
import { WayContext } from "../../src/components/family/context";
import { familyView } from "../../src/components/family/family-panel";
import { WINDOW_BUTTONS_OFFSET } from "../../src/components/molecules/panel-header/measures";
import { openPreferences } from "../../src/preferences/state";
import { DEFAULT_LIMIT, hostPage } from "../../src/settings/host";
import { settingsPageRegistry } from "../../src/settings/pages";
import { readSystemAppearance } from "../../src/themes/system-appearance";
import { viewRegistry } from "../../src/views/registry";
import { Picker, PICKER_HEIGHT } from "./picker";
import { createWorkbench } from "./workbench";

const preferences = await openPreferences("Default", readSystemAppearance);
const workbench = createWorkbench();

viewRegistry.register(familyView);
settingsPageRegistry.register(
	hostPage({
		name: () => workbench.stage()?.source.hostName() ?? "",
		limit: workbench.limit,
		onLimit: (limit) => workbench.limit.set(limit ?? DEFAULT_LIMIT),
	}),
);

// A test shows a way and a state, and moves the time by hand, so that two pictures show the same.
host.on<Way>("way", (way) => workbench.way.set(way));
host.on<StateName>("state", (state) => workbench.show(state));
host.on<boolean>("play", (isPlaying) => workbench.stage()?.clock.setPlaying(isPlaying));
host.on<number>("advance", (milliseconds) => workbench.stage()?.clock.advance(milliseconds));

/** The state that shows, as a list, so that another one gets an application of its own. */
const shownStages = () => {
	const stage = workbench.stage();

	return stage ? [stage] : [];
};

// The application with three places for the sessions that a session started, for the owner to use and to pick one.
mount(() => (
	<Window
		id="main"
		title="Jade Agentes"
		titleBar={{ style: "hidden", controlsOffset: WINDOW_BUTTONS_OFFSET }}
		defaultSize={{ width: 1200, height: 780 + PICKER_HEIGHT }}
		minSize={{ width: 720, height: 480 + PICKER_HEIGHT }}
		restoreBounds
	>
		<View class="flex-1">
			<View class="flex-1">
				<WayContext.Provider value={workbench.way}>
					<Each of={shownStages()} key={(stage) => stage}>
						{(stage) => {
							const { source, clock, listenToLinks } = stage();

							cleanup(clock.end);

							return (
								<Application
									profile="Agentes"
									sessions={source}
									preferences={preferences}
									listenToLinks={listenToLinks}
								/>
							);
						}}
					</Each>
				</WayContext.Provider>
			</View>
			<Picker workbench={workbench} />
		</View>
	</Window>
));
