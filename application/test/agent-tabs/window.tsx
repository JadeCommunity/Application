// Icon of @jade/components names the family of this font, so the import only registers it.
import "@jade/icons/lucide.woff2";

import type { TabsVariant } from "../../src/components/molecules/agent-picker/tabs-variant";

import { host, mount, platform, signal, Storage } from "nsh";
import { Window } from "nsh/desktop";

import { Application } from "../../src/application";
import { tabsCase, tabsVariant } from "../../src/components/molecules/agent-picker/tabs-variant";
import { WINDOW_BUTTONS_OFFSET } from "../../src/components/molecules/panel-header/measures";
import { openPreferences } from "../../src/preferences/state";
import { createSamples } from "../../src/sessions/samples";
import { readSystemAppearance } from "../../src/themes/system-appearance";
import { cases, preferencesOf, variants } from "./cases";
import { Picker } from "./picker";

/** A picture names its variant and its case in the storage, because a phone hears no message of a test. */
const first = JSON.parse((await Storage.getItem("agentTabs")) ?? "{}") as { variant?: TabsVariant; shown?: number };

const preferences = await openPreferences(readSystemAppearance);
const shown = signal(first.shown ?? 0);
const isHidden = signal(false);

/** The case that is drawn. There is none for a moment, because a case starts with everything new. */
const drawn = signal<number | undefined>(undefined);

const show = (index: number) => {
	const { tab, query } = cases[index];
	Object.assign(tabsCase, { tab, query, isOpen: platform.desktop });
	preferences.change({ favoriteModels: [], lastModel: undefined, modelEfforts: {}, ...preferencesOf(cases[index]) });
	shown.set(index);
	drawn.set(undefined);
	setTimeout(() => drawn.set(index), 0);
};

tabsVariant.set(first.variant ?? variants[1].value);
show(shown());

host.on<TabsVariant>("variant", (variant) => tabsVariant.set(variant));
host.on<number>("case", show);
host.on<boolean>("hidePicker", (hides) => isHidden.set(hides));

const sources = cases.map(
	({ agents }) =>
		() =>
			createSamples([], { agents, projects: [], newProjects: [] }),
);

// A new session with the panel of the model open, in each variant of the row of the agents (T-0237).
mount(() => (
	<Window
		id="main"
		title="Jade Agentes"
		titleBar={{ style: "hidden", controlsOffset: WINDOW_BUTTONS_OFFSET }}
		defaultSize={{ width: 1200, height: 780 }}
		minSize={{ width: 720, height: 480 }}
	>
		<Each of={[drawn()].filter((index) => index !== undefined)} key={(index) => String(index)}>
			{(index) => <Application sessions={sources[index()]()} preferences={preferences} listenToLinks={() => {}} />}
		</Each>
		<Picker shown={shown()} onShow={show} isHidden={isHidden} />
	</Window>
));
