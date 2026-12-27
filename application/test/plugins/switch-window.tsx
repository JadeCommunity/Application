import type { RequestFailure } from "jade-client";

import { host } from "nsh";

import { agents, requests, sessions } from "../../src/sessions/fixtures";
import { personContent } from "../../src/sessions/messages";
import { createSamples } from "../../src/sessions/samples";
import { openWindow } from "../../src/window";

const samples = createSamples(sessions, {
	agents: agents.filter(({ plugin }) => plugin !== "codex"),
	requests,
	queues: { runner: { prompts: [{ message: "next", content: personContent("Then run the tests.") }] } },
});

host.on<RequestFailure | undefined>("fail", (failure) => samples.setFailure(failure));
host.on<boolean>("hold", (isHeld) => samples.setHeld(isHeld));

// Sessions of both plugins: one of Claude Code that waits for the person, and one of Pi that works and has a queue.
await openWindow(samples);
