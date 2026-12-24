// oxlint-disable-next-line import/no-unassigned-import -- The import only registers the font that Icon names.
import "@jade/icons/lucide.woff2";

import type { AgentRequest } from "../src/sessions/control-source";
import type { Message, Session } from "../src/sessions/session";

import { host, mount } from "nsh";
import { Window } from "nsh/desktop";

import { Application } from "../src/application";
import { WINDOW_BUTTONS_OFFSET } from "../src/components/molecules/panel-header/measures";
import { listenToLinks } from "../src/links/system";
import { openPreferences } from "../src/preferences/state";
import { agents } from "../src/sessions/fixtures";
import { createSamples } from "../src/sessions/samples";

const preferences = await openPreferences("Default");

const settings = { host: "MacBook Pro", agent: "claudeCode" } as const;
const activity = { state: "active", ageMinutes: 3, linesAdded: 1, linesRemoved: 1 } as const;

const turns: Message[] = Array.from({ length: 12 }, (_, index) => index + 1).flatMap((turn) => [
	{ identifier: `question-${turn}`, role: "person", text: `Question number ${turn}` },
	{
		identifier: `answer-${turn}`,
		role: "agent",
		text: `Answer number ${turn}. The window keeps its frame while the sidebar moves, and the panel follows its width. This line is long enough to show how wide a line of text gets in the panel before it wraps to the next one.`,
	},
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
				...claudeCode.models,
				{ value: "million", name: "Claude Opus 5.5 with a million tokens of context", efforts: [effort] },
			],
		},
		...otherAgents,
	],
	starts: { long: { agent: claudeCode.identifier, model: "million", effort: effort.value } },
};

const sessions: Session[] = [
	{ ...settings, ...activity, identifier: "many", project: "Application", title: "Many turns", transcript: turns },
	{
		...settings,
		...activity,
		identifier: "rich",
		project: "Plugins",
		title: "Rich answer",
		agent: "pi",
		transcript: [
			{ identifier: "1", role: "person", text: "Show me every part" },
			{ identifier: "2", role: "agent", text: richAnswer },
		],
	},
	{
		...settings,
		...activity,
		identifier: "long",
		project: "Host",
		title: "Long names",
		transcript: [{ identifier: "1", role: "person", text: "Go." }],
	},
];

const samples = createSamples(sessions, data);

// The agent of the rich answer asks something when the test says so.
host.on<AgentRequest>("ask", (request) => samples.controls.ask("rich", request));

// The application with transcripts that are longer than the window, an answer with every part and names that do not fit.
mount(() => (
	<Window
		id="main"
		title="Jade"
		titleBar={{ style: "hidden", controlsOffset: WINDOW_BUTTONS_OFFSET }}
		defaultSize={{ width: 1200, height: 780 }}
		minSize={{ width: 720, height: 480 }}
	>
		<Application profile="Default" sessions={samples} preferences={preferences} listenToLinks={listenToLinks} />
	</Window>
));
