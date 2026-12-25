import type { AccessibilityNode, App, Clock, OpenOptions } from "nsh/test";

import { expect, open, test } from "nsh/test";

import { FILL_OPACITIES } from "../../src/components/organisms/composer/arrival";
import { createNavigation } from "../../src/navigation/state";

const EMPTY_HEIGHT = 54;

/** From the field to the bottom of the panel: the row of the controls with the space around it. */
const FOOT_HEIGHT = 40;

const WINDOW = { platform: "macos", width: 1200, height: 780 } as const;

async function type(application: App, text: string) {
	for (const key of text) await application.keyboard.press(key === " " ? "space" : key);
}

function linkTo(prompt: string): string {
	return `jade://new-session?${new URLSearchParams({ project: "Host", prompt }).toString()}`;
}

type Edges = { top: number; bottom: number };

/** The first and the last point of a view from the top of the window. */
function edges(application: App, selector: string): Edges {
	const frame = application.layout(selector);

	if (frame === null) throw new Error(`Nothing matches ${selector}`);

	return { top: frame.y, bottom: frame.y + frame.height };
}

/** The composer with the row under it. */
function composerEdges(application: App): Edges {
	return { top: edges(application, "id:composer").top, bottom: edges(application, "id:composerFoot").bottom };
}

function middle({ top, bottom }: Edges): number {
	return (top + bottom) / 2;
}

/** The application, and the panel under its header, which a transcript fills. */
async function openWithPanel(options?: OpenOptions): Promise<{ application: App; panel: Edges }> {
	const application = await open("../../src/samples.tsx", { ...WINDOW, ...options });
	await application.press("Draw the shell on NSH");

	return { application, panel: edges(application, "id:transcript") };
}

/** The project in the header, beside the title of the new session. */
function newSessionIn(application: App, project: string): boolean {
	const slash = application.layout("text:/");
	const names = Array.from({ length: application.count(`text:${project}`) }, (_, index) =>
		application.layout(`text:${project} >> nth=${index}`),
	);

	return application.count("text:New session") > 0 && names.some((name) => slash !== null && name?.y === slash.y);
}

function readable(node: AccessibilityNode | null): AccessibilityNode[] {
	return node === null ? [] : [node, ...node.children.flatMap(readable)];
}

/** The rows of the list, from the top, as screen readers read them. The open one starts with "> ". */
function rows(application: App): string[] {
	return readable(application.accessibility()).flatMap((view) => {
		// The ring of the context is a sentence too, and has a card to expand.
		if (view.role !== "button" || !view.name.includes(". ") || view.expanded !== undefined) return [];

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
		const application = await open("../../src/samples.tsx", WINDOW);

		await application.press("Run plugins in JavaScript");
		await application.type("Prompt", "A draft of the session");
		await start(application);

		expect(newSessionIn(application, "Host")).toBe(true);
		expect(application.shows("This text came from a link")).toBe(false);
		expect(application.value("Prompt")).toBe("");

		await type(application, "go");
		expect(application.value("Prompt")).toBe("go");

		// Another one, from another place in the window. The first stays in the list.
		await application.press("label:Search sessions");
		await start(application);
		await type(application, "good");
		expect(application.value("Prompt")).toBe("good");
		expect(rows(application)[1]).toBe("go, Message not sent. Host, Claude Code on MacBook Pro");

		await application.keyboard.press("enter");
		expect(application.count("text:good")).toBe(3);
		expect(application.count("text:New session")).toBe(0);

		await type(application, "on");
		expect(application.value("Prompt")).toBe("on");
	});

test("keeps the text of a new session while another is open, and moves an empty one to the project of that", async () => {
	const application = await open("../../src/samples.tsx", WINDOW);

	await application.press("label:New session");
	expect(newSessionIn(application, "Application")).toBe(true);

	await application.press("Update the threat model");
	await application.press("label:New session");
	expect(newSessionIn(application, "Documentation")).toBe(true);

	await type(application, "half");
	await application.press("Run plugins in JavaScript");
	await application.press("label:New session");
	expect([newSessionIn(application, "Host"), application.value("Prompt")]).toEqual([true, ""]);

	await application.press("text:half");
	expect(application.value("Prompt")).toBe("half");
});

test("gives a new session the first row until its first message, when the session takes its place", async () => {
	const application = await open("../../src/samples.tsx", WINDOW);
	const count = rows(application).length;

	await application.press("Run plugins in JavaScript");
	await application.press("label:New session");
	expect(rows(application)).toHaveLength(count + 1);
	expect(rows(application).filter((row) => row.startsWith("> "))).toEqual([
		"> New session. Host, Claude Code on MacBook Pro",
	]);

	expect(rows(application)[0]).toBe("> New session. Host, Claude Code on MacBook Pro");

	await type(application, "half");
	expect(rows(application)[0]).toBe("> half, Message not sent. Host, Claude Code on MacBook Pro");

	await application.press("Update the threat model");
	expect(rows(application)[0]).toBe("half, Message not sent. Host, Claude Code on MacBook Pro");

	await application.press("text:half");
	expect(application.value("Prompt")).toBe("half");

	await application.keyboard.press("enter");
	expect(rows(application)).toHaveLength(count + 1);
	expect(rows(application).filter((row) => row.startsWith("> "))).toEqual([
		"> half, Working. Host, Claude Code on MacBook Pro",
	]);

	expect(application.count("text:New session")).toBe(0);
});

test("takes the row of a new session away with its text, when the person discards that", async () => {
	const application = await open("../../src/samples.tsx", {
		...WINDOW,
		urlScheme: "jade://new-session?project=Host&prompt=Fix%20it",
	});

	await application.press("Discard the text");
	expect(application.count("text:New session")).toBe(0);
	expect(rows(application)[0]).toMatch("> Draw the shell on NSH");
});

test("searches the row of a new session as the others", async () => {
	const application = await open("../../src/samples.tsx", WINDOW);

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
	const application = await open("../../src/samples.tsx", {
		...WINDOW,
		urlScheme: "jade://new-session?project=Host&prompt=Fix%20it",
	});

	await application.press("Update the threat model");
	await application.press("text:Fix it");
	expect(application.shows("This text came from a link")).toBe(true);

	// Return starts a line in a text that someone else may have written.
	await application.keyboard.press("enter");
	expect(application.shows("This text came from a link")).toBe(true);
});

test("goes back to the session behind it with Escape, and keeps the text and the keyboard", async () => {
	const application = await open("../../src/samples.tsx", WINDOW);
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

	await application.press("text:half");
	expect(application.value("label:Prompt")).toBe("half");
});

test("sends the first message without any project, and says everywhere that the session has none", async () => {
	const application = await open("../without-sessions.tsx", WINDOW);

	await type(application, "go");
	expect(rows(application)).toEqual(["> go, Message not sent. No project, Claude Code on MacBook Pro"]);

	await application.keyboard.press("enter");
	expect(rows(application)).toEqual(["> go, Working. No project, Claude Code on MacBook Pro"]);

	// The header has the title alone, where a project would be before a slash.
	expect(application.count("text:/")).toBe(0);
	expect(application.count("text:go")).toBe(3);

	await application.type("Search sessions", "no project");
	expect(rows(application)).toHaveLength(1);

	// The next one takes the same as the open one, which is none.
	await application.press("label:New session");
	expect(rows(application)[0]).toBe("> New session. No project, Claude Code on MacBook Pro");

	await application.keyboard.press("mod+k");
	expect(readable(application.accessibility()).map((view) => view.name)).toContain("go, No project, Working");
});

for (const { locale, prompt, title, look, needs } of [
	{
		locale: "en-US",
		prompt: "Prompt",
		title: "No agent can start yet",
		look: "Look for agents again",
		needs: ["Not installed", "Needs you to sign in"],
	},
	{
		locale: "pt-BR",
		prompt: "Prompt",
		title: "Nenhum agente consegue iniciar ainda",
		look: "Procurar agentes de novo",
		needs: ["Não instalado", "Precisa que você faça login"],
	},
])
	test(`says what the agents need when none can start, and goes on once one can, in ${locale}`, async () => {
		const application = await open("./without-agents.tsx", { ...WINDOW, locale });

		for (const text of [title, "Claude Code", "Pi", ...needs])
			expect([text, application.shows(`text:${text}`)]).toEqual([text, true]);

		// The person can write all the same, and nothing goes before an agent can start.
		await application.type(prompt, "go");
		await application.keyboard.press("enter");
		expect(application.value(prompt)).toBe("go");

		await application.press(`role:button[${look}]`);
		expect([application.count("id:noAgent"), application.value(prompt)]).toEqual([0, "go"]);

		// The caret is back in the composer.
		await application.keyboard.press("enter");
		expect([application.value(prompt), application.count("text:go")]).toEqual(["", 3]);
	});

test("leads to the plugins when the host has no agent at all", async () => {
	const application = await open("./no-agents-at-all.tsx", WINDOW);

	expect(application.shows("text:Jade has no agent to work with")).toBe(true);
	expect([application.count("id:modelPicker"), application.count("role:button[Look for agents again]")]).toEqual([
		0, 0,
	]);

	await application.press("role:button[Open the plugins]");
	await application.waitFor("role:tabpanel[Plugins]");
	expect(application.shows("text:weather")).toBe(true);
});

test("has a new session in front as long as there is no other, also after the text of a link is discarded", async () => {
	const application = await open("../without-sessions.tsx", WINDOW);

	await type(application, "half");
	await application.keyboard.press("escape");
	expect(application.value("Prompt")).toBe("half");

	await application.openWithUrl(linkTo("Fix it"));
	expect(application.shows("Jade does not have the project of this link. Open the link again when it does.")).toBe(
		true,
	);

	expect(application.value("Prompt")).toBe("half");
});

const LEAVING: [string, (application: App) => Promise<void>][] = [
	["another session", (application) => application.press("Update the threat model")],
	["Escape", (application) => application.keyboard.press("escape")],
	["the link of a session", (application) => application.openWithUrl("jade://session/runner")],
];

for (const [way, leave] of LEAVING)
	for (const { text, stays } of [
		{ text: "", stays: false },
		{ text: "  \n ", stays: false },
		{ text: "half", stays: true },
	])
		test(`${stays ? "keeps" : "forgets"} a new session with ${JSON.stringify(text)} when the person leaves it with ${way}`, async () => {
			const application = await open("../../src/samples.tsx", WINDOW);

			await application.press("label:New session");
			await application.paste("Prompt", { text });
			expect(rows(application)[0]).toMatch(stays ? `> ${text}` : "> New session");

			await leave(application);
			expect(application.count("id:draftRow")).toBe(stays ? 1 : 0);

			if (!stays) return;

			await application.press("id:draftRow");
			expect(application.value("Prompt")).toBe(text);
		});

test("keeps the row of the text of a link, and forgets it once the person took the text away", async () => {
	const application = await open("../../src/samples.tsx", { ...WINDOW, urlScheme: linkTo("Fix it") });

	await application.press("Update the threat model");
	expect(rows(application)[0]).toBe("Fix it, Message not sent. Host, Claude Code on MacBook Pro");

	await application.press("text:Fix it");
	await application.clear("Prompt");
	expect(rows(application)[0]).toBe("> New session. Host, Claude Code on MacBook Pro");

	await application.press("Update the threat model");
	expect(application.count("text:New session")).toBe(0);

	await application.press("label:New session");
	expect(application.shows("This text came from a link")).toBe(false);
});

for (const [width, height] of [
	[1200, 780],
	[720, 480],
	[1920, 1200],
])
	test(`puts the composer in the middle under the header, in a window of ${width} by ${height}`, async () => {
		const { application, panel } = await openWithPanel({ width, height });

		await application.press("label:New session");
		expect(Math.abs(middle(composerEdges(application)) - middle(panel))).toBeLessThanOrEqual(1);

		await application.paste("Prompt", { text: "1\n2\n3\n4\n5\n6\n7\n8\n9\n10\n11" });
		const grown = composerEdges(application);
		expect(Math.abs(middle(grown) - middle(panel))).toBeLessThanOrEqual(1);
		expect(grown.top).toBeGreaterThan(panel.top);

		await application.keyboard.press("enter");
		expect(edges(application, "id:composer").bottom).toBe(panel.bottom - FOOT_HEIGHT);
	});

test("puts the warning of a link and the composer in the middle together", async () => {
	const { application, panel } = await openWithPanel();
	await application.openWithUrl(linkTo("Fix it"));

	// The text of the warning is 12 points and a border away from its edge.
	const { top } = edges(application, "text:This text came from a link");
	const { bottom } = composerEdges(application);
	expect(Math.abs(middle({ top: top - 13, bottom }) - middle(panel))).toBeLessThanOrEqual(1);
});

test("shows a text that is too long for the panel from its start, and reaches its end", async () => {
	const { application, panel } = await openWithPanel();
	await application.openWithUrl(linkTo("One line of it.\n".repeat(60).trim()));

	expect(edges(application, "text:This text came from a link").top - 13).toBe(panel.top + 32);

	for (let page = 0; page < 5; page += 1) await application.keyboard.press("pagedown");

	expect(composerEdges(application).bottom).toBe(panel.bottom - 32);
});

test("keeps the line of the caret in sight while the text of a link grows past the panel", async () => {
	const { application, panel } = await openWithPanel({ height: 480 });
	await application.openWithUrl(linkTo("Fix it"));
	await application.press("Prompt");

	for (let line = 2; line <= 24; line += 1) {
		await application.keyboard.press("enter");
		const { bottom } = edges(application, "label:Prompt");
		expect([line, bottom <= panel.bottom, bottom > panel.top]).toEqual([line, true, true]);
	}
});

test("tells where the composer of a session that a first message starts comes from, and of no other", () => {
	const openings: [string, (navigation: ReturnType<typeof createNavigation>) => void][] = [
		["another session", (navigation) => navigation.openSession("other", true)],
		["the same session", (navigation) => navigation.openSession("started")],
		["a new one", (navigation) => navigation.openNewSession("next", true)],
		["Escape", (navigation) => navigation.closeNewSession(true)],
	];

	for (const [way, leave] of openings) {
		const navigation = createNavigation();
		expect(navigation.startedFrom()).toBeUndefined();

		navigation.openNewSession("draft", true);
		navigation.startSession("started", "draft");
		expect([navigation.session(), navigation.startedFrom(), navigation.focusesComposer()]).toEqual([
			"started",
			"draft",
			true,
		]);

		leave(navigation);
		expect([way, navigation.startedFrom()]).toEqual([way, undefined]);
	}
});

for (const { platform, surface, fontScale } of [
	{ platform: "macos", surface: "glass", fontScale: 1 },
	{ platform: "macos", surface: "glass", fontScale: 1.5 },
	{ platform: "windows", surface: "frosted", fontScale: 1 },
	{ platform: "linux", surface: "card", fontScale: 1 },
] as const)
	test(`ends the motion at the height and the fill that the composer has on ${platform}, with texts ${fontScale} times as large`, async () => {
		const application = await open("../../src/samples.tsx", { ...WINDOW, platform, fontScale });
		const fill = () => application.viewStyle("id:composer")?.backgroundColor?.slice(-2);

		// A request on the edge of the composer makes that as opaque as itself.
		expect(fill()).toBe(FILL_OPACITIES.card);
		await application.press("Update the threat model");

		expect(application.layout("id:composer")?.height).toBe(34 + 20 * fontScale);
		expect(fill()).toBe(FILL_OPACITIES[surface]);

		await application.press("label:New session");
		expect(fill()).toBe(FILL_OPACITIES.card);
	});

type Moving = { application: App; clock: Clock; panel: Edges };

/** Sends the first message of a new session, and stops the time a moment after its composer starts to move. */
async function openMoving(): Promise<Moving> {
	const { application, panel } = await openWithPanel({ clock: {} });
	const { clock } = application;

	if (clock === null) throw new Error("The application has no clock of its own");

	await application.press("label:New session");
	await application.paste("Prompt", { text: "one\ntwo\nthree" });
	clock.pause();
	await application.keyboard.press("enter");
	await clock.runFor(100);

	return { application, clock, panel };
}

/** Where the composer of a conversation stands, while it is empty. */
function atTheEnd(panel: Edges): Edges {
	return { top: panel.bottom - FOOT_HEIGHT - EMPTY_HEIGHT, bottom: panel.bottom - FOOT_HEIGHT };
}

test("keeps the caret and what the person types while the composer moves", async () => {
	const { application, clock, panel } = await openMoving();

	await type(application, "more");
	expect(application.value("Prompt")).toBe("more");

	// The agent works on the first message, so the next one waits over the composer until the turn ends.
	await clock.runFor(100);
	await application.keyboard.press("enter");
	await type(application, "ok");
	await clock.runFor(2000);
	expect([application.count("id:queuedPrompt"), application.value("Prompt")]).toEqual([1, "ok"]);
	expect(edges(application, "id:composer")).toEqual(atTheEnd(panel));
});

for (const { opens, act, isNew } of [
	{ opens: "a new session", act: (application: App) => application.keyboard.press("mod+n"), isNew: true },
	{ opens: "another session", act: (application: App) => application.press("Update the threat model"), isNew: false },
])
	test(`leaves everything in its place when ${opens} opens while the composer moves`, async () => {
		const { application, clock, panel } = await openMoving();

		await act(application);
		await clock.runFor(2000);

		const composer = isNew ? composerEdges(application) : edges(application, "id:composer");
		const place = isNew ? middle(panel) : middle(atTheEnd(panel));
		expect(Math.abs(middle(composer) - place)).toBeLessThanOrEqual(1);
		expect([application.count("id:composer"), application.value("Prompt")]).toEqual([1, ""]);

		await application.keyboard.press("k");
		expect(application.value("Prompt")).toBe("k");
	});

test("takes the composer to its place in a window that changes its size while the composer moves", async () => {
	const { application, clock } = await openMoving();

	await application.setViewport(900, 560);
	await clock.runFor(2000);

	const panel = edges(application, "id:transcript");
	expect(edges(application, "id:composer")).toEqual(atTheEnd(panel));
	expect(edges(application, "label:Stop").bottom).toBe(atTheEnd(panel).bottom - 13);
});
