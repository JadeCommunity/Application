import type { App } from "nsh/test";

import { expect, open, test } from "nsh/test";

const WINDOW = { platform: "macos", width: 1200, height: 780 } as const;

async function type(application: App, text: string) {
	for (const key of text) await application.keyboard.press(key === " " ? "space" : key);
}

/** The project in the header, beside the title of the new session. */
function newSessionIn(application: App, project: string): boolean {
	const slash = application.layout("text:/");
	const name = application.layout(`text:${project} >> nth=${application.count(`text:${project}`) - 1}`);

	return application.count("text:New session") === 1 && slash !== null && name?.y === slash.y;
}

const WAYS: [string, (application: App) => Promise<void>][] = [
	["its button", (application) => application.press("label:New session")],
	["Command+N", (application) => application.keyboard.press("mod+n")],
	[
		"the command center",
		async (application) => {
			await application.keyboard.press("mod+k");
			await type(application, "new");
			await application.keyboard.press("enter");
		},
	],
];

for (const [way, start] of WAYS)
	test(`starts an empty session in the project of the open one with ${way}, ready to type in`, async () => {
		const application = await open("../../src/index.tsx", WINDOW);

		await application.press("Run plugins in JavaScript");
		await application.type("Prompt", "A draft of the session");
		await start(application);

		expect(newSessionIn(application, "Host")).toBe(true);
		expect(application.shows("This text came from a link")).toBe(false);
		expect(application.value("Prompt")).toBe("");

		await type(application, "go");
		expect(application.value("Prompt")).toBe("go");

		// Once more, from another place in the window.
		await application.press("label:Search sessions");
		await start(application);
		await type(application, "od");
		expect(application.value("Prompt")).toBe("good");

		await application.keyboard.press("enter");
		expect(application.count("text:good")).toBe(3);
		expect(application.count("text:New session")).toBe(0);

		await type(application, "on");
		expect(application.value("Prompt")).toBe("on");
	});

test("keeps the text of a new session while another is open, and moves an empty one to the project of that", async () => {
	const application = await open("../../src/index.tsx", WINDOW);

	await application.press("label:New session");
	expect(newSessionIn(application, "Application")).toBe(true);

	await application.press("Update the threat model");
	await application.press("label:New session");
	expect(newSessionIn(application, "Documentation")).toBe(true);

	await type(application, "half");
	await application.press("Run plugins in JavaScript");
	await application.press("label:New session");
	expect([newSessionIn(application, "Documentation"), application.value("Prompt")]).toEqual([true, "half"]);
});

test("goes back to the text of a link, which still says where it came from", async () => {
	const application = await open("../../src/index.tsx", {
		...WINDOW,
		urlScheme: "jade://new-session?project=Host&prompt=Fix%20it",
	});

	await application.press("Update the threat model");
	await application.press("label:New session");
	expect(application.shows("This text came from a link")).toBe(true);

	// Return starts a line in a text that someone else may have written.
	await application.keyboard.press("enter");
	expect(application.shows("This text came from a link")).toBe(true);
});

test("does not offer a new session without another to take the project from", async () => {
	const application = await open("../without-sessions.tsx", WINDOW);

	await expect(application.press("label:New session")).rejects.toMatchObject({ code: "ERR_NSH_TEST_DISABLED" });
	await application.keyboard.press("mod+n");
	expect(application.count("label:Prompt")).toBe(0);
	expect(application.shows("This version of Jade can only start a session from another one.")).toBe(true);
});
