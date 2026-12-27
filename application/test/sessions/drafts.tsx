import type { HostImage } from "jade-client";

import { host } from "nsh";

import { commands, files, newProjects, requests, sessions } from "../../src/sessions/fixtures";
import { createSamples } from "../../src/sessions/samples";
import { openWindow } from "../../src/window";
import { openStorage } from "./storage";

const store = await openStorage();
const drafts = await store.read();

const samples = createSamples(sessions, {
	commands,
	files,
	newProjects,
	requests,
	drafts: store,
	images: drafts.flatMap(({ images }): HostImage[] => images),
});

host.on<string>("remove", samples.removeSession);
host.on<boolean>("hold", samples.setHeld);
host.on<boolean>("saved", store.setSaved);

await openWindow(samples);
