import type { Preferences } from "../../src/preferences/preferences";
import type { Agent } from "jade-client";

import { Storage } from "nsh";

import { newProjects, requests, sessions } from "../../src/sessions/fixtures";
import { createSamples } from "../../src/sessions/samples";
import { openWindow } from "../../src/window";

/** Opens the application with those agents and with what the person chose before. */
export async function openWithAgents(agents: Agent[], preferences: Partial<Preferences> = {}) {
	await Storage.setItem("preferences/Default", JSON.stringify(preferences));
	await openWindow(createSamples(sessions, { agents, newProjects, requests }));
}
