import "@jade/icons/lucide.woff2";

import type { SampleSession } from "../../src/sessions/samples";
import type { ContentBlock, CurrentTurn, ToolCall, TranscriptEntry } from "jade-client";

import { host, mount } from "nsh";
import { Window } from "nsh/desktop";

import { Application } from "../../src/application";
import { WINDOW_BUTTONS_OFFSET } from "../../src/components/molecules/panel-header/measures";
import { listenToLinks } from "../../src/links/system";
import { openPreferences } from "../../src/preferences/state";
import { agentMessage, personMessage } from "../../src/sessions/messages";
import { createSamples } from "../../src/sessions/samples";
import { textOf } from "../../src/sessions/transcript";

const FOLDER = "/Users/person/Developer/Application";

const base = {
	host: "MacBook Pro",
	project: "Application",
	agent: "claudeCode",
	state: "active",
	ageMinutes: 0,
	linesAdded: 0,
	linesRemoved: 0,
} as const;

function call(identifier: string, title: string, changes: Partial<ToolCall> = {}): TranscriptEntry {
	return {
		type: "toolCall",
		identifier,
		title,
		category: "read",
		status: "completed",
		content: [{ type: "text", text: `The output of ${title}` }],
		locations: [],
		...changes,
	};
}

function change(toolCall: string, path: string, oldText: string | undefined, newText: string): TranscriptEntry {
	return { type: "diff", identifier: `${toolCall}/${path}`, toolCall, path: `${FOLDER}/${path}`, oldText, newText };
}

function thought(identifier: string, text: string, answer = "", milliseconds?: number): TranscriptEntry {
	const times = milliseconds === undefined ? {} : { startedAt: 1000, endedAt: 1000 + milliseconds };
	const content: ContentBlock[] = [{ type: "thinking", text, ...times }];

	if (answer !== "") content.push({ type: "text", text: answer });

	return { type: "message", identifier, role: "assistant", content };
}

const lines = (count: number, text: string) =>
	Array.from({ length: count }, (_, index) => `${index + 1}: ${text}`).join("\n");

const FILE = lines(12, "const value = read();");

const run: TranscriptEntry[] = [
	personMessage("1", "Find why the list jumps, and fix it."),
	thought("2", "The list measures its rows late, so **the offset** can be wrong.", "I look at the list first."),
	...["list", "room", "stops", "motion"].map((name) => call(name, `Read ${FOLDER}/src/${name}.ts`)),
	call("search", "Search for scrollToEnd", { category: "search" }),
	call("test", "bun test list", {
		category: "execute",
		status: "failed",
		content: [{ type: "text", text: "1 test failed: keeps the end in sight" }],
	}),
	thought("3", "The room changes before the content does."),
	call("edit", `Edit ${FOLDER}/src/room.ts`, { category: "edit" }),
	call("again", "bun test list", { category: "execute" }),
	change(
		"edit",
		"src/room.ts",
		FILE,
		FILE.replace("4: const value = read();", "4: const value = readOnce();\n5: keep(value);"),
	),
	agentMessage("4", "The room of the composer changed one frame before the content. Both change together now."),
];

/** Scripts that call tools, as Pi runs them, and an agent that starts another one, as Claude Code does. */
const scripts: TranscriptEntry[] = [
	personMessage("1", "Count the lines of the lists."),
	thought("2", "Both files are small, so one script can read them.", "", 6200),
	call("script", "Run a script", { category: "runTools" }),
	call("script/1", "Read list.ts", { parent: "script" }),
	call("script/2", "Read room.ts", { parent: "script" }),
	agentMessage("3", "I count them now."),
	thought("4", "A search is faster.", "", 480),
	call("broken", "Run a script", { category: "runTools", status: "failed" }),
	call("broken/1", "Search for every line", { category: "search", parent: "broken" }),
	call("sum", "Run a script", { category: "runTools", content: [{ type: "text", text: "412" }] }),
	agentMessage("5", "There are 412. I let another agent check it."),
	thought("6", "It has to read both files again.", "", 125_000),
	call("agent", "Check the count", { category: "other" }),
	call("agent/1", "Read stops.ts", { parent: "agent" }),
	agentMessage("7", "Both counts are the same."),
];

const failing: Omit<CurrentTurn, "state"> = {
	stopReason: "refused",
	error: {
		message: "Claude Code is not signed in. Sign in on the host with `claude auth login`, then look for agents again.",
		standardError: ["error: no credentials", "run claude auth login"],
	},
};

const sessions: SampleSession[] = [
	{ ...base, identifier: "run", title: "Long run", transcript: run },
	{
		...base,
		identifier: "stopped",
		title: "Stopped",
		transcript: [
			personMessage("1", "Count to a thousand."),
			agentMessage("2", "One, two, three"),
			call("sleep", "sleep 600", { category: "execute", status: "cancelled", content: [] }),
		],
		turn: { stopReason: "cancelled" },
	},
	{
		...base,
		identifier: "failed",
		title: "Not signed in",
		transcript: [personMessage("1", "Say hello.")],
		turn: failing,
	},
	{
		...base,
		identifier: "large",
		title: "Large output",
		transcript: [
			personMessage("1", "Read the log, and change the names in it."),
			call("log", "cat host.log", {
				category: "execute",
				content: [{ type: "text", text: lines(50_000, "the host started a session and said so") }],
			}),
			call("rename", "Rename in names.ts", { category: "edit" }),
			change("rename", "src/names.ts", lines(5000, "const name = old;"), lines(5000, "const name = next;")),
			call("two", "Change two files", { category: "edit" }),
			change("two", "src/one.ts", "one\n", "two\n"),
			change("two", "src/new.ts", undefined, "new\n"),
			agentMessage("2", "Every name is new."),
		],
	},
	{
		...base,
		identifier: "tools",
		title: "Other tools",
		transcript: [
			personMessage("1", "Search the web."),
			call("one", "web_search", { category: "other" }),
			call("two", "mcp__github__create_issue", { category: "other" }),
			call("three", "Ask which color to use", { category: "other" }),
			call("four", "ls", { category: "execute" }),
		],
	},
	{ ...base, identifier: "scripts", title: "Scripts", transcript: scripts },
	{ ...base, identifier: "empty", title: "Growing", state: "working", transcript: [personMessage("1", "Explain it.")] },
];

const preferences = await openPreferences("Default");
const samples = createSamples(sessions);

/** A transcript of `count` entries, with answers, tool calls and changes as agents write them. */
function fill(count: number): TranscriptEntry[] {
	return Array.from({ length: Math.ceil(count / 10) }, (_, turn) => [
		personMessage(`p${turn}`, `Question number ${turn}, about the way that the list keeps its place.`),
		thought(`t${turn}`, "I look at the files first."),
		...["one", "two", "three", "four", "five"].map((name) => call(`${name}${turn}`, `Read ${FOLDER}/src/${name}.ts`)),
		call(`edit${turn}`, `Edit ${FOLDER}/src/one.ts`, { category: "edit" }),
		change(`edit${turn}`, "src/one.ts", FILE, FILE.replace("4: const value = read();", "4: const value = readOnce();")),
		agentMessage(
			`a${turn}`,
			`Answer number ${turn}. The list **keeps** its place:\n\n- It measures the rows.\n- It moves by \`offset\`.\n\n\`\`\`ts\nlist.scrollTo({ y: ${turn} });\n\`\`\``,
		),
	]).flat();
}

// The test plays the agent of the last session.
host.on<string>("say", (text) =>
	samples.changeTranscript("empty", (transcript) => {
		const last = transcript.at(-1);
		const said = last?.type === "message" && last.role === "assistant" ? textOf(last.content[0]) : undefined;

		return said === undefined
			? [...transcript, agentMessage("answer", text)]
			: [...transcript.slice(0, -1), agentMessage("answer", said + text)];
	}),
);

/** The agent goes on with its last thought, or starts one after anything else. */
host.on<string>("think", (text) =>
	samples.changeTranscript("empty", (transcript) => {
		const last = transcript.at(-1);
		const [block] = last?.type === "message" ? last.content : [];

		return last?.type === "message" && block?.type === "thinking"
			? [...transcript.slice(0, -1), thought(last.identifier, block.text + text)]
			: [...transcript, thought(`thought-${transcript.length}`, text)];
	}),
);

host.on<number>("call", (count) =>
	samples.changeTranscript("empty", (transcript) => [
		...transcript,
		...Array.from({ length: count }, (_, index) =>
			call(`${transcript.length + index}`, `Step ${transcript.length + index}`),
		),
	]),
);

/** The agent starts a tool call, or a call goes on. */
host.on<Partial<ToolCall> & { identifier: string }>("change", (changes) =>
	samples.changeTranscript("empty", (transcript) => {
		const index = transcript.findIndex((entry) => entry.type === "toolCall" && entry.identifier === changes.identifier);

		const held = transcript.at(index);

		return index === -1 || held?.type !== "toolCall"
			? [...transcript, call(changes.identifier, "", { content: [], ...changes })]
			: transcript.with(index, { ...held, ...changes });
	}),
);

host.on<number>("fill", (count) => samples.changeTranscript("empty", () => fill(count)));
host.on("endTurn", () => samples.endTurn("empty"));

// The application with what an agent does on the way to an answer: long runs, long outputs and turns that stopped.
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
