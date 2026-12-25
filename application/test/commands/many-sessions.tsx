import type { SampleSession } from "../../src/sessions/samples";
import type { SessionState } from "../../src/sessions/session";

import { personMessage } from "../../src/sessions/messages";
import { createSamples } from "../../src/sessions/samples";
import { openWindow } from "../../src/window";

const PROJECTS = ["Application", "Host", "Plugins", "Documentation"];
const WORK = ["Review", "Fix", "Measure", "Write", "Draw"];
const SUBJECTS = ["the shell", "the runner", "the threat model", "the recordings", "a sessão de emparelhamento"];

function state(index: number): SessionState {
	if (index % 700 === 699) return "waiting";

	if (index % 90 === 3) return "working";

	return index % 3 === 0 ? "settled" : "active";
}

/** 2,000 sessions, the last changed first. The sessions 700 and 1400 wait, and the third has names too long for a row. */
const sessions = Array.from({ length: 2000 }, (_, index): SampleSession => {
	const title = `${WORK[index % 5]} ${SUBJECTS[Math.floor(index / 5) % 5]}, session ${index + 1}`;

	return {
		identifier: String(index + 1),
		project: PROJECTS[index % 4],
		title,
		host: "MacBook Pro",
		agent: "pi",
		state: state(index),
		ageMinutes: index * 7,
		linesAdded: 0,
		linesRemoved: 0,
		transcript: [personMessage("1", `This is ${title}.`)],
	};
});

sessions[2].project = "A project whose name is longer than its place";
sessions[2].title = "Measure how long the window takes to open with every session of a year, and say what limits it";

await openWindow(createSamples(sessions));
