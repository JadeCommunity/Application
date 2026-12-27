import type { SamplePlugins } from "../plugins/samples";
import type { SampleSession } from "./samples";
import type {
	Agent,
	Ask,
	ConfigurationOptionChoice,
	ImageSupport,
	PluginSettings,
	Project,
	SlashCommand,
} from "jade-client";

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
		marks: { linesAdded: 312, linesRemoved: 18 },
		usage: { usedTokens: 84_210, contextWindow: 200_000, cost: { amount: 0.31, currency: "USD" } },
		transcript: [
			personMessage("1", "Draw a simple shell for the new application, so that I can see it."),
			agentMessage(
				"2",
				'The window has two parts:\n\n- The **sidebar** lists the sessions, grouped by state.\n- The **panel** shows the open session, with the composer under it.\n\nThe colours come from `theme.json`, so both appearances share the same views:\n\n```tsx\n<View class="flex-1 flex-row bg-sidebar">\n  <Sidebar />\n  <SessionPanel />\n</View>\n```\n\nShould the sidebar stay open on a narrow window?',
			),
			{
				type: "toolCall",
				identifier: "call-1",
				title: "Run the tests of the components with their coverage",
				category: "execute",
				status: "pending",
				content: [],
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
		marks: { linesAdded: 86, linesRemoved: 40 },
		usage: { usedTokens: 174_500, contextWindow: 200_000, cost: { amount: 1.94, currency: "USD" } },
		transcript: [
			personMessage("1", "Start with the runner."),
			agentMessage("2", "I am adding the crate `jade-runner` and its build for `wasm32-wasip2`."),
			{
				type: "toolCall",
				identifier: "read",
				title: "Read /Users/person/Developer/Host/Cargo.toml",
				category: "read",
				status: "completed",
				content: [{ type: "text", text: '[workspace]\nmembers = ["crates/*"]\nresolver = "3"' }],
				locations: ["/Users/person/Developer/Host/Cargo.toml"],
			},
			{
				type: "toolCall",
				identifier: "edit",
				title: "Edit /Users/person/Developer/Host/crates/jade-runner/src/lib.rs",
				category: "edit",
				status: "completed",
				content: [{ type: "text", text: "The file was changed." }],
				locations: ["/Users/person/Developer/Host/crates/jade-runner/src/lib.rs"],
			},
			{
				type: "diff",
				identifier: "edit",
				toolCall: "edit",
				path: "/Users/person/Developer/Host/crates/jade-runner/src/lib.rs",
				oldText: "pub fn run(source: &str) {\n\ttodo!()\n}\n",
				newText:
					"/// Runs a plugin until it ends.\npub fn run(source: &str) -> Result<(), Failure> {\n\treturn Runtime::new()?.evaluate(source);\n}\n",
			},
			{
				type: "toolCall",
				identifier: "build",
				title: "cargo build --package jade-runner --target wasm32-wasip2",
				category: "execute",
				status: "running",
				content: [],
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
		marks: { linesAdded: 24, linesRemoved: 9 },
		usage: { usedTokens: 9800, contextWindow: 200_000 },
		transcript: [
			personMessage("1", "Name the new repositories in the threat model."),
			agentMessage("2", "Done. It names Host and Plugins now."),
		],
	},
];

const [low, medium, high, maximum]: ConfigurationOptionChoice[] = [
	{ value: "low", name: "Low" },
	{ value: "medium", name: "Medium" },
	{ value: "high", name: "High" },
	{ value: "max", name: "Max" },
];

/** What the models that see take. The smallest one of Claude Code takes no images here. */
const images: ImageSupport = { mediaTypes: ["image/png", "image/jpeg", "image/gif", "image/webp"] };

/** The agents of a host as their plugins describe them, one of which needs the person to sign in. */
export const agents: Agent[] = [
	{
		identifier: "claude-code",
		name: "Claude Code",
		plugin: "claude-code",
		state: "installed",
		version: "2.1.211",
		models: [
			{ value: "opus", name: "Opus 5.5", efforts: [low, medium, high, maximum], defaultEffort: "high", images },
			{ value: "sonnet", name: "Sonnet 5.5", efforts: [low, medium, high, maximum], defaultEffort: "high", images },
			{ value: "haiku", name: "Haiku 5.5" },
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
		plugin: "pi",
		state: "installed",
		version: "0.81.0",
		models: [
			{ value: "openai/gpt-5.5", name: "GPT-5.5", efforts: [low, medium, high], defaultEffort: "medium", images },
			{ value: "google/gemini-3.5-pro", name: "Gemini 3.5 Pro", efforts: [low, high] },
		],
	},
	{
		identifier: "codex",
		name: "Codex",
		plugin: "codex",
		state: "signInRequired",
		hint: "Run `codex login` in a terminal to sign in.",
		models: [{ value: "gpt-5.5-codex", name: "GPT-5.5 Codex", efforts: [low, medium, high] }],
	},
];

/** The settings of a plugin with one agent, as a host gives them while nobody changed one. */
export function standardSettings(program: string): PluginSettings["settings"] {
	return [
		{
			key: "program",
			title: "Program",
			description: "The program that starts the agent. A name without a slash is searched on the host's PATH.",
			source: "default",
			control: { type: "text", value: program, default: program, choices: [] },
		},
		{
			key: "arguments",
			title: "Arguments",
			description: "Arguments that go after the ones of the plugin.",
			source: "default",
			control: { type: "arguments", value: [] },
		},
		{
			key: "environment",
			title: "Variables",
			description: "Variables for this agent only. They win over the ones of the plugin.",
			source: "default",
			control: { type: "variables", value: {} },
		},
	];
}

/** The plugins that come with Jade. */
/** The settings of the host itself. */
const hostSettings: PluginSettings = {
	plugin: "host",
	version: "0.1.0",
	builtIn: true,
	settings: [
		{
			key: "sessions.started_at_once",
			title: "Sessions that agents start",
			description: "How many of them work at the same time.",
			source: "default",
			control: { type: "integer", value: 8, default: 8, minimum: 0, maximum: 64 },
		},
	],
};

export const plugins: SamplePlugins = {
	all: [
		{
			plugin: "claude-code",
			version: "0.1.0",
			builtIn: true,
			settings: standardSettings("claude"),
			switch: { enabled: true, source: "default" },
		},
		{
			plugin: "pi",
			version: "0.1.0",
			builtIn: true,
			settings: standardSettings("pi"),
			switch: { enabled: true, source: "default" },
		},
	],
	failed: [],
	host: hostSettings,
};

/** What "New project" brings, one each time. */
export const newProjects: Project[] = ["Notes", "Website"].map((name) => ({
	identifier: name,
	name,
	folder: `/Users/person/Documents/${name}`,
	folderExists: true,
	worktrees: { newWorktree: false },
}));

/** The files that a search in each project finds. */
export const files: Readonly<Record<string, readonly string[]>> = {
	Application: [
		"application/",
		"application/src/",
		"application/src/application.tsx",
		"application/src/components/organisms/composer/",
		"application/src/components/organisms/composer/arrival.ts",
		"application/src/components/organisms/composer/attachment.tsx",
		"application/src/components/organisms/composer/classes.ts",
		"application/src/components/organisms/composer/index.tsx",
		"application/src/components/organisms/composer/phone-bar.tsx",
		"application/src/components/organisms/conversation/index.tsx",
		"application/src/components/composer-place.ts",
		"application/test/conversation.test.tsx",
		"locales/en.yml",
		"locales/pt.yml",
		"skills/verify-application/features/composer.md",
		"README.md",
	],
	Host: [
		"Cargo.toml",
		"README.md",
		"crates/",
		"crates/jade-host/src/files/index.rs",
		"crates/jade-host/src/files/ranking.rs",
		"crates/jade-runner/",
		"crates/jade-runner/Cargo.toml",
		"crates/jade-runner/README.md",
		"crates/jade-runner/src/component.rs",
		"crates/jade-runner/src/engine.rs",
		"crates/jade-runner/src/lib.rs",
		"crates/jade-runner/src/values/driver.rs",
		"crates/jade-runner/tests/runner/engine test.rs",
		"wit/host.wit",
	],
	Documentation: ["README.md", "threat-model.md", "guides/first-steps.md"],
};

/** The commands of an agent, of the kinds that Pi has: those of its extensions, the templates of prompts and the skills. */
export const commands: Readonly<Record<string, readonly SlashCommand[]>> = {
	pi: [
		{ name: "review", description: "Review the changes of this branch", inputHint: "[branch]" },
		{
			name: "release-notes",
			description: "Write the notes of the next release from the commits",
			inputHint: "<version>",
		},
		{
			name: "skill:humanizer",
			description: "Rewrite AI-sounding text so it reads like the writer without changing what it says",
		},
		{
			name: "skill:jade-rust",
			description: "Rust rules of the Jade repositories, with the shared lints and the ban on unsafe",
		},
		{ name: "skill:jade-workflow", description: "How a task goes from its worktree to a pull request" },
	],
};

/** What the session that waits asks, one of each kind: a permission, and the four ways to answer a question. */
export const requests: Readonly<Record<string, Ask[]>> = {
	shell: [
		{
			kind: "permission",
			status: "pending",
			identifier: "coverage",
			title:
				"Run bun test packages/components --coverage --coverage-reporter=lcov --coverage-dir=.reports/components && bun run report:coverage",
			toolCall: "call-1",
			detail: "Run the tests of the components with their coverage",
			options: [
				{ identifier: "allow", name: "Allow", kind: "allowOnce" },
				{ identifier: "always", name: "Always allow", kind: "allowAlways" },
				{ identifier: "reject", name: "Reject", kind: "rejectOnce" },
			],
		},
		{
			kind: "question",
			status: "pending",
			identifier: "narrow",
			title: "Should the sidebar stay open on a narrow window?",
			detail: "The smallest window has 720 points.",
			input: {
				type: "choice",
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
			status: "pending",
			identifier: "platforms",
			title: "Which systems should the tests open?",
			detail: "Each one takes about a minute.",
			input: {
				type: "choice",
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
			status: "pending",
			identifier: "commit",
			title: "Commit the shell now?",
			input: { type: "confirmation" },
		},
		{
			kind: "question",
			status: "pending",
			identifier: "message",
			title: "What should the commit message say?",
			input: { type: "text", multiline: false, placeholder: "Draw the shell" },
		},
	],
};
