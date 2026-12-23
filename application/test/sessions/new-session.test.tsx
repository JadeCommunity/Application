import type { AccessibilityNode, App } from "nsh/test";

import { expect, open, test } from "nsh/test";

const WINDOW = { platform: "macos", width: 1200, height: 780 } as const;

async function type(application: App, text: string) {
	for (const key of text) await application.keyboard.press(key === " " ? "space" : key);
}

/** The project in the header, beside the title of the new session. */
function newSessionIn(application: App, project: string): boolean {
	const slash = application.layout("text:/");
	const name = application.layout(`text:${project} >> nth=${application.count(`text:${project}`) - 1}`);

	return application.count("text:New session") === 2 && slash !== null && name?.y === slash.y;
}

function readable(node: AccessibilityNode | null): AccessibilityNode[] {
	return node === null ? [] : [node, ...node.children.flatMap(readable)];
}

/** The rows of the list, from the top, as screen readers read them. The open one starts with "> ". */
function rows(application: App): string[] {
	return readable(application.accessibility()).flatMap((view) => {
		if (view.role !== "button" || !view.name.includes(". ")) return [];

		return [view.selected ? `> ${view.name}` : view.name];
	});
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

test("gives a new session the first row until its first message, when the session takes its place", async () => {
	const application = await open("../../src/index.tsx", WINDOW);
	const count = rows(application).length;

	await application.press("Run plugins in JavaScript");
	await application.press("label:New session");
	expect(rows(application)).toHaveLength(count + 1);
	expect(rows(application).filter((row) => row.startsWith("> "))).toEqual(["> New session. Host, Pi on MacBook Pro"]);
	expect(rows(application)[0]).toBe("> New session. Host, Pi on MacBook Pro");

	// Without a text there is nothing to go back for, and the row still leads to it.
	await application.press("Update the threat model");
	expect(rows(application)[0]).toBe("New session. Host, Pi on MacBook Pro");

	await application.press("text:New session");
	await type(application, "half");
	expect(rows(application)[0]).toBe("> New session. Host, Pi on MacBook Pro");

	await application.press("Update the threat model");
	expect(rows(application)[0]).toBe("New session, Text not sent. Host, Pi on MacBook Pro");

	await application.press("text:New session");
	expect(application.value("Prompt")).toBe("half");

	await application.keyboard.press("enter");
	expect(rows(application)).toHaveLength(count + 1);
	expect(rows(application).filter((row) => row.startsWith("> "))).toEqual(["> half, Working. Host, Pi on MacBook Pro"]);
	expect(application.count("text:New session")).toBe(0);
});

test("takes the row of a new session away with its text, when the person discards that", async () => {
	const application = await open("../../src/index.tsx", {
		...WINDOW,
		urlScheme: "jade://new-session?project=Host&prompt=Fix%20it",
	});

	await application.press("Discard the text");
	expect(application.count("text:New session")).toBe(0);
	expect(rows(application)[0]).toMatch("> Draw the shell on NSH");
});

test("searches the row of a new session as the others", async () => {
	const application = await open("../../src/index.tsx", WINDOW);

	await application.press("label:New session");
	await application.type("Search sessions", "app new");
	expect(rows(application)).toEqual(["> New session. Application, Claude Code on MacBook Pro"]);
	expect(application.count("text:No session matches “app new”.")).toBe(0);

	await application.clear("Search sessions");
	await application.type("Search sessions", "threat");
	expect(rows(application)).toHaveLength(1);
	expect(rows(application)[0]).toMatch("Update the threat model");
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

test("goes back to the session behind it with Escape, and keeps the text and the keyboard", async () => {
	const application = await open("../../src/index.tsx", WINDOW);
	const isNew = () => newSessionIn(application, "Host");

	await application.press("Run plugins in JavaScript");
	await application.press("label:New session");
	await type(application, "half");

	// This Escape only ends what the input method composes.
	await application.compose("label:Prompt", "に");
	await application.keyboard.press("escape");
	expect(isNew()).toBe(true);
	await application.compose("label:Prompt", "");

	await application.keyboard.press("escape");
	expect(isNew()).toBe(false);
	expect(application.shows("Start with the runner.")).toBe(true);

	await type(application, "k");
	expect(application.value("label:Prompt")).toBe("k");

	await application.keyboard.press("mod+n");
	expect(application.value("label:Prompt")).toBe("half");
});

test("does not offer a new session without another to take the project from", async () => {
	const application = await open("../without-sessions.tsx", WINDOW);

	await expect(application.press("label:New session")).rejects.toMatchObject({ code: "ERR_NSH_TEST_DISABLED" });
	await application.keyboard.press("mod+n");
	expect(application.count("label:Prompt")).toBe(0);
	expect(application.shows("This version of Jade can only start a session from another one.")).toBe(true);
});
