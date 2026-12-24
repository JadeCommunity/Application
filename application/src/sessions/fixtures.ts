import type { Agent, AgentRequest, Choice, Project } from "./control-source";
import type { Session } from "./session";

/** The sessions of the tests and of `verify-application`. */
export const sessions: Session[] = [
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
		transcript: [
			{
				identifier: "1",
				role: "person",
				text: "Draw a simple shell for the new application, so that I can see it.",
			},
			{
				identifier: "2",
				role: "agent",
				text: 'The window has two parts:\n\n- The **sidebar** lists the sessions, grouped by state.\n- The **panel** shows the open session, with the composer under it.\n\nThe colours come from `theme.json`, so both appearances share the same views:\n\n```tsx\n<View class="flex-1 flex-row bg-sidebar">\n  <Sidebar />\n  <SessionPanel />\n</View>\n```\n\nShould the sidebar stay open on a narrow window?',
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
		transcript: [
			{ identifier: "1", role: "person", text: "Start with the runner." },
			{
				identifier: "2",
				role: "agent",
				text: "I am adding the crate `jade-runner` and its build for `wasm32-wasip2`.",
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
			{ identifier: "1", role: "person", text: "Do both plugins give the same actions?" },
			{ identifier: "2", role: "agent", text: "Yes, for all nine recordings." },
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
		transcript: [
			{ identifier: "1", role: "person", text: "Name the new repositories in the threat model." },
			{ identifier: "2", role: "agent", text: "Done. It names Host and Plugins now." },
		],
	},
];

const [low, medium, high, maximum]: Choice[] = [
	{ value: "low", name: "Low" },
	{ value: "medium", name: "Medium" },
	{ value: "high", name: "High" },
	{ value: "max", name: "Max" },
];

/** The agents of a host as their plugins describe them, one of which needs the person to sign in. */
export const agents: Agent[] = [
	{
		identifier: "claude-code",
		name: "Claude Code",
		state: "installed",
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
		],
	},
	{
		identifier: "pi",
		name: "Pi",
		state: "installed",
		models: [
			{ value: "openai/gpt-5.5", name: "GPT-5.5", efforts: [low, medium, high], defaultEffort: "medium" },
			{ value: "google/gemini-3.5-pro", name: "Gemini 3.5 Pro", efforts: [low, high] },
		],
	},
	{
		identifier: "codex",
		name: "Codex",
		state: "signInRequired",
		hint: "Run codex login in a terminal to sign in.",
		models: [{ value: "gpt-5.5-codex", name: "GPT-5.5 Codex", efforts: [low, medium, high] }],
	},
];

/** What "New project" brings, one each time. */
export const newProjects: Project[] = ["Notes", "Website"].map((name) => ({
	identifier: name,
	name,
	folder: `/Users/person/Documents/${name}`,
	folderExists: true,
}));

/** What the session that waits asks, one of each kind: a permission, and the four ways to answer a question. */
export const requests: Readonly<Record<string, AgentRequest[]>> = {
	shell: [
		{
			kind: "permission",
			identifier: "coverage",
			title:
				"Run bun test packages/components --coverage --coverage-reporter=lcov --coverage-dir=.reports/components && bun run report:coverage",
			toolCall: { identifier: "call-1", title: "Run the tests of the components with their coverage" },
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
				type: "choice",
				multiple: false,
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
				type: "choice",
				multiple: true,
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
			input: { type: "confirmation" },
		},
		{
			kind: "question",
			identifier: "message",
			title: "What should the commit message say?",
			input: { type: "text", multiline: false, placeholder: "Draw the shell" },
		},
	],
};
