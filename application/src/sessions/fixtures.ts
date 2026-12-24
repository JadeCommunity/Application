import type { SampleSession } from "./samples";
import type { HostAgent, HostAsk, HostChoice, HostProject } from "jade-client";

import { agentMessage, personMessage } from "./messages";

/** The sessions of the tests and of `verify-application`. */
export const sessions: SampleSession[] = [
	{
		identifier: "shell",
		project: "Application",
		title: "Draw the shell on NSH",
		host: "MacBook Pro",
		agent: "claudeCode",
		state: "waiting",
		ageMinutes: 0,
		linesAdded: 312,
		linesRemoved: 18,
		usage: { usedTokens: 84_210, contextWindow: 200_000, cost: { amount: 0.31, currency: "USD" } },
		transcript: [
			personMessage("1", "Draw a simple shell for the new application, so that I can see it."),
			agentMessage(
				"2",
				'The window has two parts:\n\n- The **sidebar** lists the sessions, grouped by state.\n- The **panel** shows the open session, with the composer under it.\n\nThe colours come from `theme.json`, so both appearances share the same views:\n\n```tsx\n<View class="flex-1 flex-row bg-sidebar">\n  <Sidebar />\n  <SessionPanel />\n</View>\n```\n\nShould the sidebar stay open on a narrow window?',
			),
			{
				kind: "toolCall",
				identifier: "call-1",
				title: "Run the tests of the components with their coverage",
				category: "execute",
				status: "pending",
				blocks: [],
				locations: [],
			},
		],
	},
	{
		identifier: "runner",
		project: "Host",
		title: "Run plugins in JavaScript",
		host: "MacBook Pro",
		agent: "pi",
		state: "working",
		ageMinutes: 4,
		linesAdded: 86,
		linesRemoved: 40,
		usage: { usedTokens: 174_500, contextWindow: 200_000, cost: { amount: 1.94, currency: "USD" } },
		transcript: [
			personMessage("1", "Start with the runner."),
			agentMessage("2", "I am adding the crate `jade-runner` and its build for `wasm32-wasip2`."),
			{
				kind: "toolCall",
				identifier: "read",
				title: "Read /Users/person/Developer/Host/Cargo.toml",
				category: "read",
				status: "completed",
				blocks: [{ kind: "text", text: '[workspace]\nmembers = ["crates/*"]\nresolver = "3"' }],
				locations: ["/Users/person/Developer/Host/Cargo.toml"],
			},
			{
				kind: "toolCall",
				identifier: "edit",
				title: "Edit /Users/person/Developer/Host/crates/jade-runner/src/lib.rs",
				category: "edit",
				status: "completed",
				blocks: [{ kind: "text", text: "The file was changed." }],
				locations: ["/Users/person/Developer/Host/crates/jade-runner/src/lib.rs"],
			},
			{
				kind: "diff",
				identifier: "edit",
				toolCall: "edit",
				path: "/Users/person/Developer/Host/crates/jade-runner/src/lib.rs",
				oldText: "pub fn run(source: &str) {\n\ttodo!()\n}\n",
				newText:
					"/// Runs a plugin until it ends.\npub fn run(source: &str) -> Result<(), Failure> {\n\treturn Runtime::new()?.evaluate(source);\n}\n",
			},
			{
				kind: "toolCall",
				identifier: "build",
				title: "cargo build --package jade-runner --target wasm32-wasip2",
				category: "execute",
				status: "running",
				blocks: [],
				locations: [],
			},
		],
	},
	{
		identifier: "recordings",
		project: "Plugins",
		title: "Replay the recordings of Pi",
		host: "build-server",
		agent: "pi",
		state: "settled",
		ageMinutes: 120,
		linesAdded: 0,
		linesRemoved: 0,
		transcript: [
			personMessage("1", "Do both plugins give the same actions?"),
			agentMessage("2", "Yes, for all nine recordings."),
		],
	},
	{
		identifier: "threat-model",
		project: "Documentation",
		title: "Update the threat model",
		host: "MacBook Pro",
		agent: "claudeCode",
		state: "active",
		ageMinutes: 1440,
		linesAdded: 24,
		linesRemoved: 9,
		usage: { usedTokens: 9800, contextWindow: 200_000 },
		transcript: [
			personMessage("1", "Name the new repositories in the threat model."),
			agentMessage("2", "Done. It names Host and Plugins now."),
		],
	},
];

const [low, medium, high, maximum]: HostChoice[] = [
	{ value: "low", name: "Low" },
	{ value: "medium", name: "Medium" },
	{ value: "high", name: "High" },
	{ value: "max", name: "Max" },
];

/** The agents of a host as their plugins describe them, one of which needs the person to sign in. */
export const agents: HostAgent[] = [
	{
		identifier: "claude-code",
		name: "Claude Code",
		state: "ready",
		models: [
			{ value: "opus", name: "Opus 5.5", efforts: [low, medium, high, maximum], defaultEffort: "high" },
			{ value: "sonnet", name: "Sonnet 5.5", efforts: [low, medium, high, maximum], defaultEffort: "high" },
			{ value: "haiku", name: "Haiku 5.5", efforts: [] },
		],
		modes: [
			{ value: "default", name: "Ask", description: "Asks before it edits a file or runs a command." },
			{
				value: "acceptEdits",
				name: "Accept edits",
				description: "Edits files without asking, and asks before it runs a command.",
			},
			{ value: "plan", name: "Plan", description: "Plans and changes nothing." },
			{
				value: "bypassPermissions",
				name: "Bypass permissions",
				description: "Edits files and runs commands without asking.",
				unrestricted: true,
			},
		],
		defaultMode: "default",
	},
	{
		identifier: "pi",
		name: "Pi",
		state: "ready",
		models: [
			{ value: "openai/gpt-5.5", name: "GPT-5.5", efforts: [low, medium, high], defaultEffort: "medium" },
			{ value: "google/gemini-3.5-pro", name: "Gemini 3.5 Pro", efforts: [low, high] },
		],
		modes: [],
	},
	{
		identifier: "codex",
		name: "Codex",
		state: "signInRequired",
		hint: "Run `codex login` in a terminal to sign in.",
		models: [{ value: "gpt-5.5-codex", name: "GPT-5.5 Codex", efforts: [low, medium, high] }],
		modes: [],
	},
];

/** What "New project" brings, one each time. */
export const newProjects: HostProject[] = ["Notes", "Website"].map((name) => ({
	identifier: name,
	name,
	folder: `/Users/person/Documents/${name}`,
	folderExists: true,
}));

/** What the session that waits asks, one of each kind: a permission, and the four ways to answer a question. */
export const requests: Readonly<Record<string, HostAsk[]>> = {
	shell: [
		{
			kind: "permission",
			identifier: "coverage",
			title:
				"Run bun test packages/components --coverage --coverage-reporter=lcov --coverage-dir=.reports/components && bun run report:coverage",
			toolCall: "call-1",
			options: [
				{ identifier: "allow", name: "Allow", kind: "allowOnce" },
				{ identifier: "always", name: "Always allow", kind: "allowAlways" },
				{ identifier: "reject", name: "Reject", kind: "rejectOnce" },
			],
		},
		{
			kind: "question",
			identifier: "narrow",
			title: "Should the sidebar stay open on a narrow window?",
			detail: "The smallest window has 720 points.",
			input: {
				kind: "choice",
				multiple: false,
				takesText: true,
				options: [
					{ identifier: "open", label: "Keep it open", description: "The conversation gets narrower." },
					{ identifier: "close", label: "Close it", description: "A button brings it back." },
					{ identifier: "over", label: "Float it over the conversation" },
				],
			},
		},
		{
			kind: "question",
			identifier: "platforms",
			title: "Which systems should the tests open?",
			detail: "Each one takes about a minute.",
			input: {
				kind: "choice",
				multiple: true,
				takesText: true,
				options: [
					{ identifier: "macos", label: "macOS", description: "In a real window." },
					{ identifier: "windows", label: "Windows", description: "Without a window." },
					{ identifier: "linux", label: "Linux", description: "Without a window." },
					{ identifier: "android", label: "Android", description: "Without a window." },
				],
			},
		},
		{
			kind: "question",
			identifier: "commit",
			title: "Commit the shell now?",
			input: { kind: "confirmation" },
		},
		{
			kind: "question",
			identifier: "message",
			title: "What should the commit message say?",
			input: { kind: "text", multiline: false, placeholder: "Draw the shell" },
		},
	],
};
