import type { SettingsPage } from "../../src/settings/pages";
import type { App, OpenOptions } from "nsh/test";

import { puzzleIcon } from "@jade/icons";
import { expect, open, test } from "nsh/test";

import { findPages } from "../../src/settings/search";

const DESKTOP: OpenOptions = { platform: "macos", width: 1200, height: 780 };

const FIELD = "label:Search settings";

/** The pages in the list, in their order. */
function listed(application: App): string[] {
	const names = ["General", "Appearance", "Projects", "Plugins", "Weather"];

	return names.filter((name) => application.count(`role:tab[${name}]`) === 1);
}

const shows = (application: App, page: string) => application.count(`role:tabpanel[${page}]`) === 1;

const isOpen = (application: App) => application.windowIds().includes("settings");

async function search(application: App, words: string) {
	await application.press(FIELD);

	for (const key of words) await application.keyboard.press(key === " " ? "space" : key);
}

async function openSettings(options: OpenOptions = {}): Promise<App> {
	const application = await open("./window.tsx", { ...DESKTOP, ...options });
	await application.keyboard.press("mod+,");

	return application;
}

const pages: SettingsPage[] = [
	{
		identifier: "plugins",
		icon: puzzleIcon,
		title: () => "Plugins",
		sections: [
			{
				title: () => "Included",
				settings: [{ page: "plugins/claude-code", title: () => "Claude Code", description: () => "Version 0.1.0" }],
			},
		],
	},
	{
		identifier: "plugins/claude-code",
		parent: "plugins",
		icon: puzzleIcon,
		title: () => "Claude Code",
		sections: [
			{
				title: () => "Settings",
				settings: [
					{
						title: () => "Permissions",
						description: () => "What the agent does before it changes a file.",
						options: () => ["Ask first", "Accept"],
					},
					{ title: () => "Telemetry", description: () => "Sends how long each turn took." },
				],
			},
		],
	},
	{
		identifier: "sessions",
		icon: puzzleIcon,
		title: () => "Sessões",
		words: () => "conversations",
		sections: [
			{
				title: () => "Geral",
				settings: [
					{
						title: () => "Ordem",
						description: () => "A primeira é a mais recente.",
						options: () => ["Data de criação", "Título"],
						control: () => null,
					},
				],
			},
		],
	},
];

for (const [words, found] of [
	["", ["plugins", "sessions"]],
	["  ", ["plugins", "sessions"]],
	["plugins", ["plugins"]],
	["CLAUDE", ["plugins", "plugins/claude-code"]],
	["telemetry", ["plugins/claude-code"]],
	["each took turn", ["plugins/claude-code"]],
	["permissions accept", ["plugins/claude-code"]],
	["sessoes", ["sessions"]],
	["criacao ordem", ["sessions"]],
	["conversations", ["sessions"]],
	["telemetry ordem", []],
] as const)
	test(`finds ${found.length === 0 ? "no page" : found.join(" and ")} by "${words}"`, () => {
		expect(findPages(pages, words).map((page) => page.identifier)).toEqual([...found]);
	});

for (const [locale, title, field, searches] of [
	[
		"en-US",
		"Settings",
		"Search settings",
		{
			"theme dark": "Appearance",
			tema: "Appearance",
			portugues: "General",
			login: "General",
			"jade light": "Appearance",
		},
	],
	[
		"pt-BR",
		"Configurações",
		"Buscar configurações",
		{ "escuro tema": "Aparência", "dark theme": "Aparência", lingua: "Geral" },
	],
] as const)
	test(`finds the pages of the application in ${locale}`, async () => {
		const application = await openSettings({ locale });
		expect(application.count(`role:tablist[${title}]`)).toBe(1);

		for (const [words, page] of Object.entries(searches)) {
			await application.type(`label:${field}`, words);
			expect([application.count("role:tab"), application.count(`role:tab[${page}]`)]).toEqual([1, 1]);
			await application.clear(`label:${field}`);
		}
	});

test("finds a registered page by the name of a setting, also when it comes during the search", async () => {
	const application = await openSettings();

	await search(application, "forecast");
	expect(listed(application)).toEqual([]);

	await application.host.send("page");
	expect(listed(application)).toEqual(["Weather"]);
});

test("opens with the focus on the open page and not in the field", async () => {
	const application = await openSettings();

	await application.keyboard.press("a");
	expect(application.value(FIELD)).toBe("");

	await application.keyboard.press("down");
	expect(shows(application, "Appearance")).toBe(true);
});

test("keeps the page in front while the person types, and opens the first result with Return", async () => {
	const application = await openSettings();

	await search(application, "colors");
	expect([listed(application), shows(application, "General")]).toEqual([["Appearance"], true]);

	await application.keyboard.press("enter");
	expect(shows(application, "Appearance")).toBe(true);

	await application.keyboard.press("s");
	expect(application.value(FIELD)).toBe("colorss");
});

test("leaves the page as it is when Return has no result to open", async () => {
	const application = await openSettings();
	await application.keyboard.press("down");

	await application.press(FIELD);
	await application.keyboard.press("enter");
	expect(shows(application, "Appearance")).toBe(true);

	await search(application, "volcano");
	await application.keyboard.press("enter");
	expect(shows(application, "Appearance")).toBe(true);
});

test("goes on to the open page with Down, and from there through the list", async () => {
	const application = await openSettings();
	await application.keyboard.press("down");

	await application.press(FIELD);
	await application.keyboard.press("down");
	expect(shows(application, "Appearance")).toBe(true);

	await application.keyboard.press("up");
	expect(shows(application, "General")).toBe(true);
});

test("goes on to the first result with Down, and opens it, when the open page is not among them", async () => {
	const application = await openSettings();

	await search(application, "colors");
	await application.keyboard.press("down");
	expect(shows(application, "Appearance")).toBe(true);

	await application.keyboard.press("a");
	expect(application.value(FIELD)).toBe("colors");
});

for (const [place, leaveField] of [
	["the field", async () => {}],
	["the list", (application: App) => application.keyboard.press("down")],
	["the page", (application: App) => application.press("role:switch")],
] as const)
	test(`clears the words with Escape in ${place}, and never closes the settings`, async () => {
		const application = await openSettings();

		await search(application, "theme");
		await leaveField(application);

		await application.keyboard.press("escape");
		expect([application.value(FIELD), listed(application)]).toEqual([
			"",
			["General", "Appearance", "Projects", "Plugins"],
		]);

		await application.keyboard.press("escape");
		expect(isOpen(application)).toBe(true);
	});

test("closes an open list of options with Escape and keeps the words", async () => {
	const application = await openSettings();

	await search(application, "colors");
	await application.keyboard.press("enter");
	await application.press("label:Light theme");
	await application.keyboard.press("escape");
	expect([application.value(FIELD), isOpen(application)]).toEqual(["colors", true]);
});

test("says what was searched when nothing is found", async () => {
	const application = await openSettings();

	await search(application, "volcano ");
	expect(application.shows("No setting matches “volcano”.")).toBe(true);
	expect(shows(application, "General")).toBe(true);
});

test("forgets the words when the settings close", async () => {
	const application = await openSettings();

	await search(application, "colors");
	await application.window("settings").pressClose();

	await application.keyboard.press("mod+,");
	expect([application.value(FIELD), listed(application)]).toEqual([
		"",
		["General", "Appearance", "Projects", "Plugins"],
	]);
});
