import "@jade/icons/lucide.woff2";

import type { DraftStore } from "../../src/sessions/draft-store";
import type { HostDraft, HostImage } from "jade-client";

import { host, mount, signal, Storage } from "nsh";
import { Window } from "nsh/desktop";

import { Application } from "../../src/application";
import { WINDOW_BUTTONS_OFFSET } from "../../src/components/molecules/panel-header/measures";
import { listenToLinks } from "../../src/links/system";
import { openPreferences } from "../../src/preferences/state";
import { newProjects, requests, sessions } from "../../src/sessions/fixtures";
import { createSamples } from "../../src/sessions/samples";

/** The key of the drafts in the storage of NSH, which a test hands from one application to the next. */
const KEY = "drafts";

const kept = new Map(
	(JSON.parse((await Storage.getItem(KEY)) ?? "[]") as HostDraft[]).map((draft) => [draft.identifier, draft] as const),
);

const isSaved = signal(true);
const save = () => void Storage.setItem(KEY, JSON.stringify([...kept.values()]));

/** The storage of NSH in the place of the disk. */
const store: DraftStore = {
	read: () => Promise.resolve([...kept.values()]),
	keep: (draft) => {
		kept.set(draft.identifier, draft);
		save();
	},
	remove: (session) => {
		kept.delete(session);
		save();
	},
	flush: () => Promise.resolve(),
	isSaved,
};

const samples = createSamples(sessions, {
	newProjects,
	requests,
	drafts: store,
	images: [...kept.values()].flatMap(({ images }): HostImage[] => images),
});

host.on<string>("remove", samples.removeSession);
host.on<number>("delay", samples.setDelay);
host.on<boolean>("saved", (saved) => isSaved.set(saved));

const [preferences, drafts] = await Promise.all([openPreferences("Default"), store.read()]);

mount(() => (
	<Window
		id="main"
		title="Jade"
		titleBar={{ style: "hidden", controlsOffset: WINDOW_BUTTONS_OFFSET }}
		defaultSize={{ width: 1200, height: 780 }}
		minSize={{ width: 720, height: 480 }}
	>
		<Application
			profile="Default"
			sessions={samples}
			drafts={drafts}
			preferences={preferences}
			listenToLinks={listenToLinks}
		/>
	</Window>
));
