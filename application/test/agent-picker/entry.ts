import type { Preferences } from "../../src/preferences/preferences";
import type { Agent } from "jade-client";

import { host, Storage } from "nsh";

import { filmedDrag, trial } from "../../src/components/molecules/agent-picker/trial";
import { newProjects, requests, sessions } from "../../src/sessions/fixtures";
import { createSamples } from "../../src/sessions/samples";
import { openWindow } from "../../src/window";

/** Opens the application with those agents, for the drawings of T-0237. What a drawing changes comes as a message. */
export async function openDrawing(agents: Agent[], preferences: Partial<Preferences> = {}) {
	await Storage.setItem("preferences/Default", JSON.stringify(preferences));
	host.on<Partial<ReturnType<typeof trial>>>("trial", (changes) => trial.update((shown) => ({ ...shown, ...changes })));
	host.on<number>("hold", (point) => filmedDrag.hold?.(point));
	host.on("release", () => filmedDrag.release?.(true));
	await openWindow(createSamples(sessions, { agents, newProjects, requests }));
}
