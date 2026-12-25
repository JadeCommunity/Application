import type { DraftStore } from "../../src/sessions/draft-store";
import type { HostDraft, HostImage } from "jade-client";

import { host, signal, Storage } from "nsh";

import { newProjects, requests, sessions } from "../../src/sessions/fixtures";
import { createSamples } from "../../src/sessions/samples";
import { openWindow } from "../../src/window";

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
host.on<boolean>("hold", samples.setHeld);
host.on<boolean>("saved", (saved) => isSaved.set(saved));

await openWindow(samples);
