import type { SampleSession } from "../../src/sessions/samples";
import type { RequestFailure } from "jade-client";

import { host } from "nsh";

import { agentMessage, personMessage } from "../../src/sessions/messages";
import { createSamples } from "../../src/sessions/samples";
import { openWindow } from "../../src/window";

const session = (identifier: string, title: string, changes: Partial<SampleSession> = {}): SampleSession => ({
	identifier,
	title,
	host: "MacBook Pro",
	project: "Application",
	agent: "pi",
	state: "active",
	ageMinutes: 1,
	transcript: [personMessage("1", `Begin with ${title}.`), agentMessage("2", `${title} is on its way.`)],
	...changes,
});

const samples = createSamples(
	[
		session("quiet", "Update the threat model"),
		session("other", "Read the logs", { ageMinutes: 5 }),
		session("lead", "Rewrite the queue", { state: "working" }),
		session("host", "The queue in the host", { state: "working", parent: "lead" }),
		session("screen", "The queue on the screen", { parent: "lead" }),
		session("tests", "The tests of the queue", { state: "waiting", parent: "host" }),
		session("queued", "Name the repositories", { ageMinutes: 9 }),
		session("settled", "Sign the release", { state: "settled", ageMinutes: 90 }),
	],
	{
		queues: {
			queued: {
				prompts: [{ message: "next", content: [{ type: "text", text: "And the plugins." }] }],
				paused: "turnNotFinished",
			},
		},
	},
);

// The test plays the host, and another client of it.
host.on<RequestFailure | false>("failing", (failure) => samples.setFailure(failure || undefined));
host.on<string>("removeElsewhere", samples.removeSession);

// Sessions to delete: one that rests, one that works with others under it at two levels, and one with a queue.
await openWindow(samples);
