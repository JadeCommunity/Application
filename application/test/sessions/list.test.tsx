import { expect, open, test } from "nsh/test";

const WINDOW = { platform: "macos", width: 1200, height: 780 } as const;

for (const { language, count, week } of [
	{ language: "en-US", count: "+12,480", week: "7d" },
	{ language: "pt-BR", count: "+12.480", week: "7 dias" },
	{ language: "pt-PT", count: "+12.480", week: "7 dias" },
	{ language: "fr-FR", count: "+12,480", week: "7d" },
])
	test(`writes ages and counts in the language of the texts for a person of ${language}`, async () => {
		const application = await open("./crowded.tsx", { ...WINDOW, height: 2000, locale: language });

		for (const text of [count, week]) expect([text, application.shows(text)]).toEqual([text, true]);
	});

test("follows the second language of a person whose first one the application lacks", async () => {
	const application = await open("./crowded.tsx", {
		...WINDOW,
		locale: "fr-FR",
		localeSettings: { languages: ["fr-FR", "pt-PT"] },
	});

	expect([application.shows("Aguardando você"), application.shows("+12.480")]).toEqual([true, true]);
});
