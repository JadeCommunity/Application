import type { Session } from "./session";

/** Stand-ins until `jade-client` gives the profile and the sessions of a host. */
export const profile = "Default";

export const sessions: Session[] = [
	{
		identifier: "shell",
		project: "Application",
		title: "Draw the shell on NSH",
		host: "MacBook Pro",
		agent: "claudeCode",
		model: "Opus 5.5",
		effort: "High",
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
		model: "Opus 5.5",
		effort: "High",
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
		model: "Opus 5.5",
		effort: "High",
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
		model: "Opus 5.5",
		effort: "High",
		state: "settled",
		ageMinutes: 1440,
		linesAdded: 24,
		linesRemoved: 9,
		transcript: [
			{ identifier: "1", role: "person", text: "Name the new repositories in the threat model." },
			{ identifier: "2", role: "agent", text: "Done. It names Host and Plugins now." },
		],
	},
];
