import type { SampleSession } from "../src/sessions/samples";
import type { Ask } from "jade-client";

import { host } from "nsh";

import { agents } from "../src/sessions/fixtures";
import { agentMessage, personMessage } from "../src/sessions/messages";
import { createSamples } from "../src/sessions/samples";
import { openWindow } from "../src/window";

const settings = { host: "MacBook Pro", agent: "claudeCode" } as const;
const activity = { state: "active", ageMinutes: 3, marks: { linesAdded: 1, linesRemoved: 1 } } as const;

const turns = Array.from({ length: 12 }, (_, index) => index + 1).flatMap((turn) => [
	personMessage(`question-${turn}`, `Question number ${turn}`),
	agentMessage(
		`answer-${turn}`,
		`Answer number ${turn}. The window keeps its frame while the sidebar moves, and the panel follows its width. This line is long enough to show how wide a line of text gets in the panel before it wraps to the next one.`,
	),
]);

const richAnswer = `# First level

See the [guide](https://example.com/guide), the [session](jade://session/many) and the [file](file:///etc/hosts).

## Second level

- [x] A task that is done
- [ ] A task that waits

### Third level

\`\`\`ts
// The comment of a person
const answer = "forty two";
const selected = sessions.filter((session) => session.state === "waiting").map((session) => session.title);
\`\`\`

| File | Added | Removed | What changed |
| --- | --- | --- | --- |
| [application](https://example.com/file)/src/components/organisms/conversation/index.tsx | 312 | 18 | Opens at its end |

A paragraph after them that is long enough to wrap, so that the width of a line of text can be read against that of the code and of the table above it, and against the composer below.

> [!CAUTION]
> This removes the file.
`;

const [claudeCode, ...otherAgents] = agents;
const effort = { value: "extra", name: "Extra high" };

const data = {
	agents: [
		{
			...claudeCode,
			models: [
				...(claudeCode.models ?? []),
				{ value: "million", name: "Claude Opus 5.5 with a million tokens of context", efforts: [effort] },
			],
		},
		...otherAgents,
	],
	starts: { long: { agent: claudeCode.identifier, model: { model: "million", effort: effort.value } } },
};

const sessions: SampleSession[] = [
	{ ...settings, ...activity, identifier: "many", project: "Application", title: "Many turns", transcript: turns },
	{
		...settings,
		...activity,
		identifier: "rich",
		project: "Plugins",
		title: "Rich answer",
		agent: "pi",
		transcript: [personMessage("1", "Show me every part"), agentMessage("2", richAnswer)],
	},
	{
		...settings,
		...activity,
		identifier: "long",
		project: "Host",
		title: "Long names",
		transcript: [personMessage("1", "Go.")],
	},
];

const samples = createSamples(sessions, data);

// The agent of the rich answer asks something when the test says so.
host.on<Ask>("ask", (request) => samples.ask("rich", request));

host.on<string>("endTurn", (session) => samples.endTurn(session));

// The application with transcripts that are longer than the window, an answer with every part and names that do not fit.
await openWindow(samples);
