import type { App } from "nsh/test";

import { xIcon } from "@jade/icons";
import { expect, open, test } from "nsh/test";

const WINDOW = { platform: "macos", width: 1200, height: 780 } as const;

test("finds a session by words of its project, its title and its host, in any order and without accents", async () => {
	const application = await open("../../src/index.tsx", WINDOW);

	for (const [search, title] of [
		["javascript host", "Run plugins in JavaScript"],
		["build-server", "Replay the recordings of Pi"],
		["  MODEL   docum ", "Update the threat model"],
	]) {
		await application.type("Search sessions", search);
		expect(application.shows(title)).toBe(true);
		await application.clear("Search sessions");
	}

	const crowded = await open("./crowded.tsx", WINDOW);
	await crowded.type("Search sessions", "pessoa sessao");
	expect([crowded.shows("Waiting for you"), crowded.shows("Settled")]).toEqual([true, false]);
});

for (const [way, clear] of [
	["Escape", (application: App) => application.keyboard.press("escape")],
	["its button", (application: App) => application.press("Clear the search")],
	[
		"its button and the keyboard",
		async (application: App) => {
			await application.keyboard.press("tab");
			await application.keyboard.press("space");
		},
	],
] as const)
	test(`clears the search with ${way}, and keeps the focus in it`, async () => {
		const application = await open("../../src/index.tsx", WINDOW);

		await application.press("label:Search sessions");
		expect(application.count(`text:${xIcon}`)).toBe(0);

		for (const key of "threat") await application.keyboard.press(key);

		expect(application.shows("Replay the recordings of Pi")).toBe(false);

		await clear(application);
		expect([application.value("Search sessions"), application.count(`text:${xIcon}`)]).toEqual(["", 0]);
		expect(application.shows("Replay the recordings of Pi")).toBe(true);

		await application.keyboard.press("a");
		expect(application.value("Search sessions")).toBe("a");
	});

test("says what was searched when nothing is found", async () => {
	const application = await open("../../src/index.tsx", WINDOW);

	await application.type("Search sessions", " volcano ");
	expect(application.shows("No session matches “volcano”.")).toBe(true);
});

test("closes the ring of a working session when the person asks for less motion", async () => {
	for (const reducedMotion of [false, true]) {
		const application = await open("../../src/index.tsx", { ...WINDOW, reducedMotion });
		const { borderColors } = application.viewStyle("id:workingMark") ?? {};

		expect(new Set(borderColors).size).toBe(reducedMotion ? 1 : 2);
	}
});

for (const { language, count, now, week } of [
	{ language: "en-US", count: "+12,480", now: "now", week: "7d" },
	{ language: "pt-BR", count: "+12.480", now: "agora", week: "7 dias" },
	{ language: "pt-PT", count: "+12.480", now: "agora", week: "7 dias" },
	{ language: "fr-FR", count: "+12,480", now: "now", week: "7d" },
])
	test(`writes ages and counts in the language of the texts for a person of ${language}`, async () => {
		const application = await open("./crowded.tsx", { ...WINDOW, height: 2000, locale: language });

		for (const text of [count, now, week]) expect([text, application.shows(text)]).toEqual([text, true]);

		expect([application.shows("+0"), application.shows("−0"), application.shows("−3")]).toEqual([false, false, true]);
	});

test("follows the second language of a person whose first one the application lacks", async () => {
	const application = await open("./crowded.tsx", {
		...WINDOW,
		locale: "fr-FR",
		localeSettings: { languages: ["fr-FR", "pt-PT"] },
	});

	expect([application.shows("Aguardando você"), application.shows("+12.480")]).toEqual([true, true]);
});

test("leaves half of the header to the title beside a long project, in the smallest window", async () => {
	const application = await open("./crowded.tsx", { platform: "macos", width: 720, height: 480 });

	await application.drag("label:Resize the sidebar", { x: 200 });

	const project = application.layout("text:customer-identity-and-access-management >> nth=1");
	const title = application.layout(
		"text:Corrigir a sessão que expira enquanto a pessoa ainda escreve uma mensagem longa >> nth=1",
	);

	expect(title).toMatchObject({ clipped: false });
	expect(title?.width).toBeGreaterThan(100);
	expect(project?.width).toBeLessThan(160);
});
