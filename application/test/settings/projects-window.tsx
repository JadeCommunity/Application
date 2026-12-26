import type { SampleSession } from "../../src/sessions/samples";
import type { Project, RequestFailure } from "jade-client";

import { host } from "nsh";

import { createSamples } from "../../src/sessions/samples";
import { openWindow } from "../../src/window";

const project = (identifier: string, name: string, folder: string, folderExists = true): Project => ({
	identifier,
	name,
	folder,
	folderExists,
});

const jade = project("jade", "Jade", "/Users/person/Developer/Jade");
const website = project("website", "Website", "/Users/person/Documents/Website");

/** Two projects have the same name, one has no folder any more, and one has no session. */
const projects = [
	jade,
	project("jade-copy", "Jade", "/Volumes/Backup/Jade"),
	project("notes", "Notes", "/Users/person/Documents/Notes", false),
	project("empty", "Empty", "/Users/person/Developer/Empty"),
];

const session = (
	identifier: string,
	name: string | undefined,
	state: SampleSession["state"],
	title: string,
): SampleSession => ({
	identifier,
	project: name,
	title,
	host: "MacBook Pro",
	agent: "claudeCode",
	state,
	ageMinutes: 1,
	linesAdded: 0,
	linesRemoved: 0,
	transcript: [],
});

const samples = createSamples(
	[
		session("draws", "Jade", "working", "Draw the window"),
		session("asks", "Jade", "waiting", "Ask about the window"),
		session("rests", "Jade", "active", "Rest after the window"),
		session("over", "Jade", "settled", "Put the window away"),
		session("writes", "Notes", "active", "Write a note"),
		session("alone", undefined, "active", "Work without a project"),
	],
	{ projects, newProjects: [website, jade] },
);

host.on<RequestFailure | undefined>("fail", (failure) => samples.setFailure(failure));
host.on<string>("remove", (identifier) => void samples.removeProject(identifier));

// Projects in every state, for their pages in the settings.
await openWindow(samples);
