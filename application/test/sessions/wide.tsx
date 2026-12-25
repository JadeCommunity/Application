import "@jade/icons/lucide.woff2";

import type { SampleSession } from "../../src/sessions/samples";
import type { ToolCall, TranscriptEntry } from "jade-client";

import { host, mount } from "nsh";
import { Window } from "nsh/desktop";

import { Application } from "../../src/application";
import { WINDOW_BUTTONS_OFFSET } from "../../src/components/molecules/panel-header/measures";
import { listenToLinks } from "../../src/links/system";
import { openPreferences } from "../../src/preferences/state";
import { agentMessage, personMessage } from "../../src/sessions/messages";
import { createSamples } from "../../src/sessions/samples";

const base = {
	host: "MacBook Pro",
	project: "Application",
	agent: "claudeCode",
	state: "active",
	ageMinutes: 3,
	linesAdded: 0,
	linesRemoved: 0,
} as const;

const COMMAND =
	"bun test packages/components --coverage --coverage-reporter=lcov --coverage-dir=.reports/components && bun run report:coverage --open";

const ANSWER = `The tests pass:

\`\`\`sh
${COMMAND}
ls
\`\`\`

A short one:

\`\`\`ts
const one = 1;
\`\`\`

| File | Added | Removed | What changed | Who asked for it | Where it is used |
| --- | --- | --- | --- | --- | --- |
| application/src/components/organisms/conversation/index.tsx | 312 | 18 | Opens at its end | The owner of the project | In every [session](https://example.com/session) that opens |

- A table in a list:

  | One | Two |
  | --- | --- |
  | 1 | 2 |

The end of the answer.`;

function call(identifier: string, title: string, changes: Partial<ToolCall> = {}): TranscriptEntry {
	return {
		type: "toolCall",
		identifier,
		title,
		category: "execute",
		status: "completed",
		content: [],
		locations: [],
		...changes,
	};
}

const sessions: SampleSession[] = [
	{
		...base,
		identifier: "answer",
		title: "Wide answer",
		transcript: [personMessage("1", "Run the tests."), agentMessage("2", ANSWER)],
	},
	{
		...base,
		identifier: "commands",
		title: "Long commands",
		transcript: [
			personMessage("1", "Run the tests."),
			call("output", COMMAND, { content: [{ type: "text", text: "12 tests passed" }] }),
			call("silent", `rm -rf .reports &&\n  ${COMMAND}`),
			call("read", "Read src/list.ts", { category: "read" }),
		],
	},
	{
		...base,
		identifier: "growing",
		title: "Growing",
		state: "working",
		transcript: [personMessage("1", "Run the tests."), agentMessage("2", "")],
	},
];

const preferences = await openPreferences("Default");
const samples = createSamples(sessions);

// The test plays the agent of the last session, which writes the answer of the first one.
host.on<number>("write", (length) =>
	samples.changeTranscript("growing", ([asked]) => [asked, agentMessage("2", ANSWER.slice(0, length))]),
);

host.on("endTurn", () => samples.endTurn("growing"));

// The application with answers, commands and tables that are wider than the conversation.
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
