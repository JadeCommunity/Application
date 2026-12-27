import type { AccessibilityNode, App, OpenOptions } from "nsh/test";

import { expect, open, test } from "nsh/test";

import { createDrafts } from "../../src/sessions/drafts";
import { sessions } from "../../src/sessions/fixtures";
import { createSamples } from "../../src/sessions/samples";

/**
 * The list shows what a press did in the frame after it (`press-hold.ts`). On the clock of the system a step can end just
 * before that frame when the machine is busy. On a clock of its own a step ends after it.
 */
const WINDOW = { platform: "macos", width: 1200, height: 780, clock: {} } as const;
const PROMPT = "label:Prompt";
const ROW = "id:draftRow";
const PICTURES = { uris: ["file:///Users/person/Desktop/Hills.jpg", "file:///Users/person/Desktop/Chart.png"] };

function openApplication(options?: OpenOptions): Promise<App> {
	return open("./drafts.tsx", { ...WINDOW, ...options });
}

/** The application as it starts again, with what the last one kept. */
function reopen(application: App, options?: OpenOptions): Promise<App> {
	return openApplication({ storage: application.storage(), ...options });
}

function readable(node: AccessibilityNode | null): AccessibilityNode[] {
	return node === null ? [] : [node, ...node.children.flatMap(readable)];
}

/** The rows of the drafts, from the top, as screen readers read them. The open one starts with "> ". */
function rows(application: App): string[] {
	const names = readable(application.accessibility()).flatMap((view) =>
		view.role === "button" && view.name.includes(" on MacBook Pro")
			? [view.selected ? `> ${view.name}` : view.name]
			: [],
	);

	return names
		.slice(0, application.count(ROW))
		.map((name) => name.replace(". ", " | ").replace(", Claude Code on MacBook Pro", ""));
}

async function draft(application: App, text: string) {
	await application.keyboard.press("mod+n");
	await application.paste(PROMPT, { text });
}

async function press(application: App, ...keys: string[]) {
	for (const key of keys) await application.keyboard.press(key);
}

test("lists each new session with a text or an image, the last one first, and an empty one only while it is open", async () => {
	const application = await openApplication();
	expect(application.shows("role:header[Drafts]")).toBe(false);

	await application.press("Run plugins in JavaScript");
	await draft(application, "\n  Fix the login \nand the rest");
	await application.press("Update the threat model");
	await draft(application, "Second");
	await application.keyboard.press("mod+n");
	await application.paste(PROMPT, PICTURES);

	// A new session starts in the project of the draft that was open.
	expect(rows(application)).toEqual([
		"> 2 images, Message not sent | Documentation",
		"Second, Message not sent | Documentation",
		"Fix the login, Message not sent | Host",
	]);

	await application.keyboard.press("mod+n");
	expect(rows(application)[0]).toBe("> New session | Documentation");

	// An empty one that is open is new enough.
	await application.keyboard.press("mod+n");
	expect(application.count(ROW)).toBe(4);

	await application.press("text:Fix the login");
	expect([application.value(PROMPT), application.count(ROW)]).toEqual(["\n  Fix the login \nand the rest", 3]);
	expect(application.dialogs()).toEqual([]);

	await application.type("Search sessions", "second doc");
	expect(rows(application)).toEqual(["Second, Message not sent | Documentation"]);
});

test("makes a draft of a new session that the person left before its image was there, and of no deleted one", () => {
	const samples = createSamples(sessions);
	const drafts = createDrafts(samples);
	const image = { file: "/images/0.png", mediaType: "image/png", width: 4, height: 3 };

	const left = drafts.begin({ settings: { project: "Host" }, projectName: "Host" });
	drafts.forgetEmpty(undefined);
	expect(drafts.newSessions()).toEqual([]);

	drafts.writeImages(left, [image]);
	expect(drafts.newSessions()).toMatchObject([{ identifier: left, projectName: "Host" }]);

	drafts.delete(left);
	drafts.forgetDeleted();
	drafts.writeImages(left, [image]);
	expect([drafts.newSessions(), drafts.has(left)]).toEqual([[], false]);
});

test("keeps the title of a draft with its text, and its place", async () => {
	const application = await openApplication();
	await draft(application, "One");
	await draft(application, "Two");
	await application.press("text:One");
	await application.clear(PROMPT);
	await application.type(PROMPT, "Uno");

	expect(rows(application)).toEqual(["Two, Message not sent | Application", "> Uno, Message not sent | Application"]);
});

test("has everything again after it closed: the drafts, and the text, the images and the answer in a session", async () => {
	const first = await openApplication();

	// The answer to the question, with an option and a text.
	await first.press("Draw the shell on NSH");
	await first.type(PROMPT, "For the next turn");
	await first.paste(PROMPT, PICTURES);

	await first.openWithUrl("jade://new-session?project=Host&prompt=Fix%20it");
	await first.press("id:agentPicker");
	await first.press("text:Haiku 5.5");
	await draft(first, "Mine");
	await first.press("id:projectPicker");
	await first.press("text:Plugins");
	await first.keyboard.press("mod+n");

	const second = await reopen(first);
	expect(rows(second)).toEqual(["Mine, Message not sent | Plugins", "Fix it, Message not sent | Host"]);
	expect([second.value(PROMPT), second.count("id:draftImage")]).toEqual(["For the next turn", 2]);

	await second.press("text:Fix it");
	expect(second.shows("This text came from a link")).toBe(true);
	expect(second.shows("text:Haiku 5.5")).toBe(true);

	await second.press("text:Mine");
	expect([second.value(PROMPT), second.shows("This text came from a link")]).toEqual(["Mine", false]);

	// The images can be sent.
	await second.press("Draw the shell on NSH");
	await second.press("label:Remove Hills.jpg, 1 of 2");
	expect((await reopen(second)).count("id:draftImage")).toBe(1);
});

for (const [way, act] of [
	[
		"the menu of its row",
		async (application: App) => {
			await application.rightClick("text:Second");
			await application.press("role:menuitem[Delete the draft]");
		},
	],
	[
		"the button of its row",
		async (application: App) => {
			await application.hover("text:Second");
			await application.press("label:Delete the draft");
		},
	],
	[
		"Delete",
		async (application: App) => {
			await application.press("label:Search sessions");
			await press(application, "tab", "home", "down", "backspace");
		},
	],
] as const)
	test(`deletes a draft with ${way}, and brings it back in its place`, async () => {
		const application = await openApplication();
		await draft(application, "First");
		await draft(application, "Second");
		await draft(application, "Third");

		await act(application);
		expect(rows(application)).toEqual([
			"> Third, Message not sent | Application",
			"Second, Deleted | Application",
			"First, Message not sent | Application",
		]);

		// The disk forgot it at once.
		expect((await reopen(application)).count("text:Second")).toBe(0);

		await application.press("label:Bring the draft back");
		expect(rows(application)[1]).toBe("Second, Message not sent | Application");
		expect((await reopen(application)).count("text:Second")).toBe(1);

		await act(application);
		await application.hover(`${ROW} >> nth=0`);
		await application.hover(PROMPT);
		await application.press(PROMPT);
		expect(rows(application)).toEqual([
			"> Third, Message not sent | Application",
			"First, Message not sent | Application",
		]);

		expect(application.dialogs()).toEqual([]);
	});

test("shows what was behind a draft that the person deletes while it is open, and gives the caret to its composer", async () => {
	const application = await openApplication();
	await application.press("Update the threat model");
	await draft(application, "Half");

	await application.hover(ROW);
	await application.press("label:Delete the draft");
	expect(application.shows("Done. It names Host and Plugins now.")).toBe(true);
	expect(rows(application)).toEqual(["Half, Deleted | Documentation"]);

	await press(application, "o", "k");
	expect(application.value(PROMPT)).toBe("ok");

	// Its row opens it again.
	await application.press("text:Half");
	expect([application.value(PROMPT), rows(application)]).toEqual([
		"Half",
		["> Half, Message not sent | Documentation"],
	]);
});

test("brings a draft back with the keyboard, from the button beside its row", async () => {
	const application = await openApplication();
	await draft(application, "Half");
	await application.press("Update the threat model");

	await application.press("label:Search sessions");
	await press(application, "tab", "home", "delete");
	expect(rows(application)).toEqual(["Half, Deleted | Application"]);

	await press(application, "right", "space");
	expect(rows(application)).toEqual(["Half, Message not sent | Application"]);

	// Backspace in the search is only for the search.
	await application.press("label:Search sessions");
	await press(application, "x", "backspace");
	expect(rows(application)).toEqual(["Half, Message not sent | Application"]);
});

test("makes a session of the draft that is sent, and leaves the others and their texts as they are", async () => {
	const application = await openApplication();
	await draft(application, "First");
	await draft(application, "Second");
	await application.keyboard.press("enter");

	expect(rows(application)).toEqual(["First, Message not sent | Application"]);
	expect(application.count("label:Second, Working. Application, Claude Code on MacBook Pro")).toBe(1);
	expect(rows(await reopen(application))).toEqual(["First, Message not sent | Application"]);
});

test("sends two drafts at once, each into its own session, and deletes neither meanwhile", async () => {
	const application = await openApplication();
	await application.host.send("hold", true);
	await draft(application, "First");
	await application.keyboard.press("enter");
	await draft(application, "Second");
	await application.keyboard.press("enter");

	await application.hover(`${ROW} >> nth=1`);
	expect(application.count("label:Delete the draft")).toBe(0);

	await application.host.send("hold", false);
	await application.waitUntil(() => application.count(ROW) === 0);
	expect(application.count("label:First, Working. Application, Claude Code on MacBook Pro")).toBe(1);
	expect(application.count("label:Second, Working. Application, Claude Code on MacBook Pro")).toBe(1);
	expect([application.value(PROMPT), JSON.parse(application.storage().drafts)]).toEqual(["", []]);
});

test("forgets the draft of a session once the host says that it is gone, and of no other", async () => {
	const first = await openApplication();
	const keeps = async (title: string) => {
		await first.press(title);
		await first.type(PROMPT, `For ${title}`);
	};

	await keeps("Update the threat model");
	await keeps("Run plugins in JavaScript");
	expect(JSON.parse(first.storage().drafts)).toHaveLength(2);

	await first.host.send("remove", "threat-model");
	expect(first.storage().drafts).not.toContain("For Update");
	expect(first.storage().drafts).toContain("For Run");

	// One that went while the application was closed.
	const gone = { identifier: "gone", text: "Nobody has it", images: [], mentions: [], comments: [], answers: [] };
	const second = await openApplication({
		storage: { drafts: JSON.stringify([gone, ...JSON.parse(first.storage().drafts)]) },
	});

	expect(second.storage().drafts).not.toContain("Nobody has it");
	expect(second.storage().drafts).toContain("For Run");
});

test("says that the disk does not take the drafts, for as long as that is so", async () => {
	for (const [locale, text] of [
		["en-US", "Jade cannot save what you have not sent. It stays only until Jade quits. See if the disk is full."],
		[
			"pt-BR",
			"O Jade não consegue salvar o que você não enviou. Isso fica só até você encerrar o Jade. Veja se o disco está cheio.",
		],
	]) {
		const application = await openApplication({ locale, width: 720, height: 480 });
		expect(application.shows(text)).toBe(false);

		await application.host.send("saved", false);
		expect(application.layout(`text:${text}`)).toMatchObject({ clipped: false });

		await application.host.send("saved", true);
		expect(application.shows(text)).toBe(false);
	}
});

test("opens with 200 drafts, and types in one of them", async () => {
	const drafts = Array.from({ length: 200 }, (_, index) => ({
		identifier: `draft-${index}`,
		text: `Draft number ${index}\n${"More of it. ".repeat(40)}`,
		images: [],
		mentions: [],
		comments: [],
		answers: [],
		newSession: { begunAt: index, project: "Host", agent: "claude-code" },
	}));

	const application = await openApplication({ storage: { drafts: JSON.stringify(drafts) } });

	expect(application.count(ROW)).toBe(200);
	await application.press("text:Draft number 150");

	for (const key of "abcdefghijklmnopqrst") await application.keyboard.press(key);

	expect(application.value(PROMPT)).toMatch(/abcdefghijklmnopqrst/);
});
