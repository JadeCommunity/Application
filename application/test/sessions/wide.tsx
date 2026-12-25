import type { SampleSession } from "../../src/sessions/samples";
import type { ToolCall, ToolCallCommand, TranscriptEntry } from "jade-client";

import { host } from "nsh";

import { agentMessage, personMessage } from "../../src/sessions/messages";
import { createSamples } from "../../src/sessions/samples";
import { openWindow } from "../../src/window";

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

function edit(name: string, oldText: string, newText: string): TranscriptEntry[] {
	return [
		call(name, `Edit src/${name}`, { category: "edit" }),
		{ type: "diff", identifier: `${name}/diff`, toolCall: name, path: `src/${name}`, oldText, newText },
	];
}

/** A call as the host gives it now, with the command apart from the words about it. */
function commandCall(identifier: string, title: string, command: ToolCallCommand): TranscriptEntry {
	return call(identifier, title, { command, content: [{ type: "text", text: `The output of ${identifier}` }] });
}

const SCRIPT = `cd src &&\n  ${COMMAND} |\n\ttail -5\n`;
const WORDS =
	"Run the tests of every component with their coverage, write the report beside the others and open it at the end";

/** A command that writes a file, as long as the host lets it be. */
const LONGEST_COMMAND =
	`cat > numbers.txt <<'EOF'\n${"A line of the file, in a command that is far too long.\n".repeat(2400)}`.slice(
		0,
		131_072,
	);

const LINE = `const rows = sessions.filter(({ state }) => state === "working").map(({ identifier, title }) => ({ identifier, title, label: t("sessionList.row", { title }) }))`;

/** A file that a program wrote, whose only line changes at its end. */
const BUNDLE = "function read(a,b){return a+b}".repeat(2000);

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
		identifier: "whole",
		title: "Whole commands",
		transcript: [
			personMessage("1", "Run the tests."),
			commandCall("described", "Run the tests", { text: SCRIPT, description: "Run the tests" }),
			commandCall("wordy", WORDS, { text: "bun test", description: WORDS }),
			commandCall("first line", "Run cd src &&", { text: SCRIPT }),
			commandCall("longest", "Write the numbers", {
				text: LONGEST_COMMAND,
				description: "Write the numbers",
				charactersLeftOut: 68_942,
			}),
		],
	},
	{
		...base,
		identifier: "changes",
		title: "Long changed lines",
		transcript: [
			personMessage("1", "Sort the rows."),
			...edit("list.ts", `${LINE};\n`, `${LINE}.sort(byTitle);\n`),
			...edit("many.ts", "", `${Array.from({ length: 30 }, (_, index) => `${LINE}[${index}];`).join("\n")}\n`),
			...edit("bundle.min.js", `${BUNDLE};read(1,2)`, `${BUNDLE};read(3,4)`),
			agentMessage("2", "The rows are sorted."),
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

const samples = createSamples(sessions);

// The test plays the agent of the last session, which writes the answer of the first one.
host.on<number>("write", (length) =>
	samples.changeTranscript("growing", ([asked]) => [asked, agentMessage("2", ANSWER.slice(0, length))]),
);

host.on("endTurn", () => samples.endTurn("growing"));

// The application with answers, commands and tables that are wider than the conversation.
await openWindow(samples);
