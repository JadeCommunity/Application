// oxlint-disable-next-line import/no-unassigned-import -- The import only registers the font that Icon names.
import "@jade/icons/lucide.woff2";

import type { Message, Session } from "../src/sessions/session";

import { mount } from "nsh";
import { Window } from "nsh/desktop";

import { Application } from "../src/application";
import { listenToLinks } from "../src/links/system";
import { openPreferences } from "../src/preferences/state";

const preferences = await openPreferences("Default");

const settings = { host: "MacBook Pro", agent: "claudeCode", model: "Opus 5.5", effort: "High" } as const;
const activity = { state: "settled", ageMinutes: 3, linesAdded: 1, linesRemoved: 1 } as const;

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
\`\`\`

> [!CAUTION]
> This removes the file.
`;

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
		model: "Claude Opus 5.5 with a million tokens of context",
		effort: "Extra high",
		transcript: [{ identifier: "1", role: "person", text: "Go." }],
	},
];

// The application with transcripts that are longer than the window, an answer with every part and names that do not fit.
mount(() => (
	<Window
		id="main"
		title="Jade"
		titleBar={{ style: "hidden", controlsOffset: { x: 16, y: 19 } }}
		defaultSize={{ width: 1200, height: 780 }}
		minSize={{ width: 720, height: 480 }}
	>
		<Application profile="Default" sessions={sessions} preferences={preferences} listenToLinks={listenToLinks} />
	</Window>
));
