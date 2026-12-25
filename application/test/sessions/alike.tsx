import type { HostModel, HostProject } from "jade-client";

import { agents, sessions } from "../../src/sessions/fixtures";
import { createSamples } from "../../src/sessions/samples";
import { openWindow } from "../../src/window";

const project = (folder: string): HostProject => ({
	identifier: folder,
	name: "application",
	folder: `/Users/person/Developer/${folder}/customer-identity/services/session-gateway/packages/application`,
	folderExists: true,
});

const model = (region: string): HostModel => ({
	value: region,
	name: `Opus 5.5 with a million tokens of context (preview, ${region})`,
	efforts: [],
});

const [claudeCode] = agents;

// Projects whose names are the same and whose folders end alike, and models whose names begin alike.
await openWindow(
	createSamples(sessions, {
		projects: [project("Clients"), project("Archive")],
		agents: [{ ...claudeCode, models: [model("us-east-1"), model("eu-west-3")] }],
	}),
);
