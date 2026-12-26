import type { AccessibilityNode, App } from "nsh/test";

import { pencilIcon } from "@jade/icons";
import { expect, open, test } from "nsh/test";

import { sessions } from "../../src/sessions/fixtures";
import { groupSessions } from "../../src/sessions/groups";
import { defaultThemes } from "../../src/themes/theme";
import { contrast, over } from "../colors";

const WINDOW = { platform: "macos", width: 1200, height: 780 } as const;

const MINUTES_PER_DAY = 24 * 60;

function readable(node: AccessibilityNode | null): AccessibilityNode[] {
	return node === null ? [] : [node, ...node.children.flatMap(readable)];
}

/** The headings of the groups and the rows, as screen readers read them. */
function rows(application: App): string[] {
	return readable(application.accessibility()).flatMap((view) => {
		// The title of the open session is a heading of its own.
		if (view.role === "header") return view.current ? [] : [`# ${view.name}`];

		// Only a row is a sentence, besides the ring of the context, which has a card to expand.
		const isRow = view.role === "button" && view.name.includes(". ") && view.expanded === undefined;

		return isRow ? [view.name] : [];
	});
}

/** The date of so many days ago, as `language` writes it. */
function dateBefore(days: number, language: string, options: Intl.DateTimeFormatOptions): string {
	return new Date(Date.now() - days * MINUTES_PER_DAY * 60_000).toLocaleDateString(language, options);
}

/** Whether the row that holds a text is whole between the search and the button of the settings. */
function isInSight(application: App, name: string): boolean {
	const row = application.layout(`role:button[${name}]`);
	const [top, bottom] = [application.layout("id:searchField"), application.layout("label:Settings")];

	return (
		row !== null && top !== null && bottom !== null && row.y >= top.y + top.height && row.y + row.height <= bottom.y
	);
}

test("puts the session that waits the longest first, and the one that changed last in the other groups", () => {
	const [example] = sessions;
	const session = (identifier: string, state: typeof example.state, ageMinutes: number) => ({
		...example,
		identifier,
		state,
		ageMinutes,
	});

	const data = [
		session("settled 40", "settled", 40),
		session("waits 1", "waiting", 1),
		session("works 3", "working", 3),
		session("active 60", "active", 60),
		session("waits 90", "waiting", 90),
		session("settled 5", "settled", 5),
		session("active 2", "active", 2),
		session("waits 7", "waiting", 7),
		session("also waits 7", "waiting", 7),
	];

	const order = groupSessions(data).flatMap((group) => group.sessions.map(({ identifier }) => identifier));
	expect(order).toEqual([
		"waits 90",
		"waits 7",
		"also waits 7",
		"waits 1",
		"active 2",
		"active 60",
		"works 3",
		"settled 5",
		"settled 40",
	]);

	expect(data[0].identifier).toBe("settled 40");
	expect(groupSessions([data[2]]).map(({ state }) => state)).toEqual(["working"]);
});

test("lists the longest wait above a shorter one", async () => {
	const application = await open("./crowded.tsx", WINDOW);

	expect(rows(application).slice(0, 2)).toEqual([
		"# Waiting for you",
		"Waiting since yesterday, Waiting for you, yesterday. Application, Claude Code on MacBook Pro",
	]);
});

for (const { locale, prompt, resize, draft, name } of [
	{
		locale: "en-US",
		prompt: "Prompt",
		resize: "Resize the sidebar",
		draft: "Message not sent",
		name: "Waiting for you, 12 minutes ago, Message not sent. ",
	},
	{
		locale: "pt-BR",
		prompt: "Prompt",
		resize: "Redimensionar a barra lateral",
		draft: "Mensagem não enviada",
		name: "Aguardando você, há 12 minutos, Mensagem não enviada. ",
	},
])
	test(`marks a session with a text that was not sent, in the narrowest sidebar and in ${locale}`, async () => {
		const application = await open("./crowded.tsx", { ...WINDOW, locale });
		const mark = `text:${pencilIcon}`;

		await application.drag(`label:${resize}`, { x: -80 });
		await application.press("text:/^Corrigir a sessão/ >> nth=0");
		await application.type(prompt, "Half a sentence");
		expect(application.count(mark)).toBe(0);

		await application.press("text:Waiting since yesterday");
		expect(application.count(mark)).toBe(1);
		expect(application.layout(mark)).toMatchObject({ width: 12, clipped: false });
		expect(rows(application).filter((row) => row.includes(name))).toHaveLength(1);

		await application.hover(mark);
		await application.waitUntil(() => application.texts().some((text) => text.endsWith(draft)));

		// In sight again, it needs no mark. Blanks alone are no text.
		await application.press("text:/^Corrigir a sessão/ >> nth=0");
		expect(application.count(mark)).toBe(0);
		await application.clear(prompt);
		await application.type(prompt, "  ");
		await application.press("text:Waiting since yesterday");
		expect(application.count(mark)).toBe(0);
	});

test("takes the mark away with the message that was sent", async () => {
	const application = await open("../../src/samples.tsx", WINDOW);

	await application.press("Update the threat model");
	await application.type("Prompt", "Go on");
	await application.press("Send");
	await application.press("Run plugins in JavaScript");
	expect(application.count(`text:${pencilIcon}`)).toBe(0);
});

for (const key of ["enter", "space"])
	test(`opens a session with ${key} on its row and types in it, and only moves with the arrows`, async () => {
		const application = await open("../../src/samples.tsx", WINDOW);

		await application.press("label:Search sessions");
		for (const move of ["tab", "down", "down"]) await application.keyboard.press(move);

		await application.keyboard.press("a");
		expect([application.value("Prompt"), application.shows("Start with the runner.")]).toEqual(["", false]);

		await application.keyboard.press(key);
		expect(application.shows("Start with the runner.")).toBe(true);
		expect(application.value("Prompt")).toBe("");

		await application.keyboard.press("b");
		expect(application.value("Prompt")).toBe("b");
	});

async function pressKeys(application: App, ...keys: string[]) {
	for (const key of keys) await application.keyboard.press(key);
}

/** The title of the session whose row says that it is the open one. */
function openTitle(application: App): string | undefined {
	return readable(application.accessibility())
		.find((view) => view.selected)
		?.name.split(",")[0];
}

/** The title of the row with the keyboard. That of a session that can be settled or brought back shows its button. */
function rowWithKeyboard(application: App): string | undefined {
	const button = application.layout("label:Settle the session") ?? application.layout("label:Bring the session back");
	const [title] = rows(application).flatMap((row) => {
		const frame = row.startsWith("#") ? null : application.layout(`role:button[${row}]`);

		return button !== null && frame?.y === button.y - 4 ? [row.split(",")[0]] : [];
	});

	return title;
}

test("goes through 23 sessions with one stop of Tab, and opens the one where Return is pressed", async () => {
	const application = await open("./crowded.tsx", WINDOW);

	await application.press("label:Search sessions");
	await pressKeys(application, "tab", "down", "down");
	expect([openTitle(application), rowWithKeyboard(application)]).toEqual(["Waiting since yesterday", "Answered 1"]);

	await pressKeys(application, "enter");
	expect(openTitle(application)).toBe("Answered 1");

	// One more Tab leaves the list, for the button of the settings, the ring of the context, the button that copies the code,
	// the step that opens to its command, and then the composer.
	await application.press("label:Search sessions");
	await pressKeys(application, "tab", "down", "tab", "tab", "tab", "tab", "tab", "a");
	expect([openTitle(application), application.value("Prompt")]).toEqual(["Answered 1", "a"]);
});

test("goes to the ends of the list and no further, and comes back to where the arrows were", async () => {
	const application = await open("./crowded.tsx", WINDOW);
	const heading = "role:button[Settled 12]";
	const isInList = (selector: string) => {
		const [frame, bottom] = [application.layout(selector), application.layout("label:Settings")];

		return frame !== null && bottom !== null && frame.y + frame.height <= bottom.y;
	};

	await application.press("label:Search sessions");
	await pressKeys(application, "tab", "end", "down", "down");
	expect(isInList(heading)).toBe(true);
	await pressKeys(application, "up", "up");
	expect(rowWithKeyboard(application)).toBe("More than a year ago");

	await pressKeys(application, "tab", "shift+tab", "up");
	expect(rowWithKeyboard(application)).toBe("More than a week ago");

	await pressKeys(application, "home", "up", "up", "down", "down");
	expect(rowWithKeyboard(application)).toBe("Answered 1");

	// What opens takes the place of where the arrows were.
	await application.press("text:Answered 4");
	await application.press("label:Search sessions");
	await pressKeys(application, "tab");
	expect(rowWithKeyboard(application)).toBe("Answered 4");
});

test("folds the settled sessions with the keyboard, and goes from their heading to them", async () => {
	const application = await open("./crowded.tsx", WINDOW);
	const isShown = () => application.shows("Session 1");

	await application.press("label:Search sessions");
	await pressKeys(application, "tab", "end", "left");
	expect(isShown()).toBe(false);

	for (const [unfold, fold] of [
		["right", "left"],
		["enter", "enter"],
		["space", "space"],
	]) {
		await pressKeys(application, unfold);
		expect([unfold, isShown()]).toEqual([unfold, true]);
		await pressKeys(application, fold);
		expect([fold, isShown()]).toEqual([fold, false]);
	}

	await pressKeys(application, "right", "down");
	expect(rowWithKeyboard(application)).toBe("Session 1");
	await pressKeys(application, "end");
	expect([rowWithKeyboard(application), isInSight(application, LAST)]).toEqual(["Session 12", true]);
});

test("settles a session with the keyboard, takes it back with the same key and goes on from there", async () => {
	const application = await open("./crowded.tsx", WINDOW);
	const hasRow = (name: string) => rows(application).some((row) => row.startsWith(name));

	await application.press("label:Search sessions");
	await pressKeys(application, "tab", "down", "down", "right", "enter");
	expect([hasRow("Answered 1, Settled"), hasRow("# Settled 13")]).toEqual([true, true]);

	await pressKeys(application, "enter");
	expect([hasRow("Answered 1, Active"), hasRow("# Settled 12")]).toEqual([true, true]);

	await pressKeys(application, "space", "down");
	expect(rowWithKeyboard(application)).toBe("Answered 2");

	// Left goes back from the button to the row, which Return opens.
	await pressKeys(application, "right", "left", "enter");
	expect([openTitle(application), hasRow("Answered 1"), hasRow("# Settled 13")]).toEqual(["Answered 2", false, true]);
});

test("goes from the search to the first session that it found", async () => {
	const application = await open("./crowded.tsx", WINDOW);

	await application.press("label:Search sessions");
	await pressKeys(application, "tab", "down", "down", "down");

	for (const [search, first] of [
		["ago", "A week ago"],
		["session 1", "Session 1"],
	]) {
		await application.type("Search sessions", search);
		await pressKeys(application, "down");
		expect(rowWithKeyboard(application)).toBe(first);
		await application.clear("Search sessions");
	}
});

test("types in the session that is open already after a press on its row", async () => {
	const application = await open("../../src/samples.tsx", WINDOW);

	await application.press("text:Draw the shell on NSH >> nth=0");
	await application.keyboard.press("a");
	expect(application.value("Prompt")).toBe("a");
});

async function openWithCommandCenter(application: App, words: string) {
	await application.keyboard.press("mod+k");
	for (const key of words) await application.keyboard.press(key === " " ? "space" : key);

	await application.keyboard.press("enter");
}

/** The last session of the list. Its group is folded until it opens. */
const LAST = "Session 12, Settled, now. Application, Claude Code on MacBook Pro";

for (const [way, openLast] of [
	["the command center", (application: App) => openWithCommandCenter(application, "session 12")],
	["a link", (application: App) => application.openWithUrl("jade://session/more-11")],
] as const)
	test(`brings the row of a session in sight that opens with ${way}, whatever the search`, async () => {
		const application = await open("./crowded.tsx", WINDOW);
		expect(isInSight(application, LAST)).toBe(false);

		await openLast(application);
		expect(isInSight(application, LAST)).toBe(true);

		// It is open already, and the search hides it.
		await application.type("Search sessions", "week");
		expect(application.count(`role:button[${LAST}]`)).toBe(0);
		await openLast(application);
		expect([application.value("Search sessions"), isInSight(application, LAST)]).toEqual(["", true]);

		// A search that finds it stays.
		await application.type("Search sessions", "session");
		await openLast(application);
		expect([application.value("Search sessions"), isInSight(application, LAST)]).toEqual(["session", true]);
	});

test("brings the row of a new session in sight, and that of the session it becomes, whatever the search", async () => {
	const application = await open("./crowded.tsx", WINDOW);
	const project = "customer-identity-and-access-management";

	await openWithCommandCenter(application, "session 12");
	await application.keyboard.press("mod+n");
	expect(isInSight(application, "New session. Application, Claude Code on MacBook Pro")).toBe(true);

	await application.type("Search sessions", "week");
	await application.keyboard.press("mod+n");
	expect(application.value("Search sessions")).toBe("");

	await application.type("Search sessions", "new");
	await application.type("Prompt", "Go");
	await application.press("Send");
	expect(application.value("Search sessions")).toBe("");
	expect(isInSight(application, "Go, Working. Application, Claude Code on MacBook Pro")).toBe(true);

	await application.type("Search sessions", "week");
	await application.openWithUrl(`jade://new-session?project=${project}&prompt=Fix%20it`);
	expect(application.value("Search sessions")).toBe("");

	await application.type("Search sessions", project);
	await application.openWithUrl(`jade://new-session?project=${project}&prompt=Fix%20it`);
	expect(application.value("Search sessions")).toBe(project);
});

test("leaves the list where it is for a press on a row in sight, and the search for a key in it", async () => {
	const application = await open("./crowded.tsx", WINDOW);
	const place = (title: string) => application.layout(`text:${title} >> nth=0`)?.y;

	await openWithCommandCenter(application, "session 12");
	const before = place("Session 10");
	await application.press("text:Session 10 >> nth=0");
	expect(place("Session 10")).toBe(before);

	await application.type("Search sessions", "week");
	expect([application.value("Search sessions"), application.shows("A week ago")]).toEqual(["week", true]);
});

test("shows the row of a session that opened while the sidebar was hidden", async () => {
	const application = await open("./crowded.tsx", WINDOW);

	await application.keyboard.press("mod+b");
	await openWithCommandCenter(application, "session 12");
	await application.keyboard.press("mod+b");
	expect(isInSight(application, LAST)).toBe(true);
});

test("finds a session by words of its project, its title and its host, in any order and without accents", async () => {
	const application = await open("../../src/samples.tsx", WINDOW);

	for (const [search, title] of [
		["javascript host", "Run plugins in JavaScript"],
		["build-server", "Replay the recordings of Pi"],
		["  MODEL   docum ", "Update the threat model"],
	]) {
		await application.type("Search sessions", search);
		expect(rows(application).filter((name) => !name.startsWith("#"))).toHaveLength(1);
		expect(application.shows(title)).toBe(true);
		await application.clear("Search sessions");
	}

	const crowded = await open("./crowded.tsx", WINDOW);
	await crowded.type("Search sessions", "pessoa sessao");
	expect(rows(crowded)).toHaveLength(2);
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
		const application = await open("../../src/samples.tsx", WINDOW);

		await application.press("label:Search sessions");
		expect(application.count("label:Clear the search")).toBe(0);

		for (const key of "threat") await application.keyboard.press(key);

		expect(application.shows("Run plugins in JavaScript")).toBe(false);

		await clear(application);
		expect([application.value("Search sessions"), application.count("label:Clear the search")]).toEqual(["", 0]);
		expect(application.shows("Run plugins in JavaScript")).toBe(true);

		await application.keyboard.press("a");
		expect(application.value("Search sessions")).toBe("a");
	});

test("says what was searched when nothing is found", async () => {
	const application = await open("../../src/samples.tsx", WINDOW);

	await application.type("Search sessions", " volcano ");
	expect(application.shows("No session matches “volcano”")).toBe(true);

	// The list of a window is narrow, and the words are enough there.
	expect(application.shows("id:emptySign")).toBe(false);

	await application.press("role:button[Clear the search] >> nth=1");
	expect(application.value("Search sessions")).toBe("");
	expect(application.shows("No session matches “volcano”")).toBe(false);
});

for (const { locale, names, changes } of [
	{
		locale: "en-US",
		names: [
			"# Waiting for you",
			"Draw the shell on NSH, Waiting for you, now. Application, Claude Code on MacBook Pro",
			"# Active",
			"Update the threat model, Active, yesterday. Documentation, Claude Code on MacBook Pro",
			"# Working",
			"Run plugins in JavaScript, Working. Host, Pi on MacBook Pro",
			"# Settled 1",
			"Replay the recordings of Pi, Settled, 2 hours ago. Plugins, Pi on build-server",
		],
		changes: ["Lines added: 312, removed: 18", "Lines added: 24, removed: 9", "Lines added: 86, removed: 40"],
	},
	{
		locale: "pt-BR",
		names: [
			"# Aguardando você",
			"Draw the shell on NSH, Aguardando você, agora. Application, Claude Code em MacBook Pro",
			"# Ativas",
			"Update the threat model, Ativa, ontem. Documentation, Claude Code em MacBook Pro",
			"# Em andamento",
			"Run plugins in JavaScript, Em andamento. Host, Pi em MacBook Pro",
			"# Encerradas 1",
			"Replay the recordings of Pi, Encerrada, há 2 horas. Plugins, Pi em build-server",
		],
		changes: [
			"Linhas adicionadas: 312, removidas: 18",
			"Linhas adicionadas: 24, removidas: 9",
			"Linhas adicionadas: 86, removidas: 40",
		],
	},
])
	test(`reads each group as a heading and each row once, with its state and its agent, in ${locale}`, async () => {
		const application = await open("../../src/samples.tsx", { ...WINDOW, locale });

		await application.press(names[6].replace("# ", "").replace(" 1", ""));
		expect(rows(application)).toEqual(names);
		expect(readable(application.accessibility()).flatMap((view) => view.description ?? [])).toEqual(changes);
	});

test("closes the ring of a working session when the person asks for less motion", async () => {
	for (const reducedMotion of [false, true]) {
		const application = await open("../../src/samples.tsx", { ...WINDOW, reducedMotion });
		const { borderColors } = application.viewStyle("id:workingMark") ?? {};

		expect(new Set(borderColors).size).toBe(reducedMotion ? 1 : 2);
	}
});

for (const colorScheme of ["light", "dark"] as const)
	test(`tells the open session from the one under the pointer in ${colorScheme}`, async () => {
		const application = await open("../../src/samples.tsx", { ...WINDOW, colorScheme });
		const fill = (name: string) => application.viewStyle(`role:button[${name}]`)?.backgroundColor;
		const [, first, , , , second] = rows(application);

		// The accent at 8 percent.
		const mint = `${defaultThemes[colorScheme].colors.primary}14`;
		expect([fill(first), fill(second)]).toEqual([mint, undefined]);

		await application.hover("text:Run plugins in JavaScript");
		expect(fill(second)).toBeDefined();
		expect(fill(second)).not.toBe(mint);

		await application.hover("text:Draw the shell on NSH >> nth=0");
		expect(fill(first)).toBe(mint);
	});

for (const { language, count, minutes, now, week } of [
	{ language: "en-US", count: "+12,480", minutes: "12m", now: "now", week: "7d" },
	{ language: "pt-BR", count: "+12.480", minutes: "12 min", now: "agora", week: "7 dias" },
	{ language: "pt-PT", count: "+12.480", minutes: "12 min", now: "agora", week: "7 dias" },
	{ language: "fr-FR", count: "+12,480", minutes: "12m", now: "now", week: "7d" },
])
	test(`writes ages and counts in the language of the texts for a person of ${language}`, async () => {
		const application = await open("./crowded.tsx", { ...WINDOW, height: 2000, locale: language });

		for (const text of [count, minutes, now, week]) expect([text, application.shows(text)]).toEqual([text, true]);

		expect([application.shows("+0"), application.shows("−0"), application.shows("−3")]).toEqual([false, false, true]);
	});

for (const [language, dates] of [
	["en-US", "en-US"],
	["en-GB", "en-GB"],
	["pt-BR", "pt-BR"],
	["pt-PT", "pt-BR"],
	["fr-FR", "en-US"],
])
	test(`writes an age of more than a week as a date for a person of ${language}`, async () => {
		const application = await open("./crowded.tsx", { ...WINDOW, height: 2000, locale: language });

		// In the first week of a year, 8 days ago was in another one, and the date has its year too.
		const lately = dateBefore(8, dates, { day: "numeric", month: "short" });
		expect(application.texts().some((text) => text.startsWith(lately))).toBe(true);

		const old = dateBefore(400, dates, { day: "numeric", month: "short", year: "numeric" });
		expect(application.shows(old)).toBe(true);
	});

test("follows the second language of a person whose first one the application lacks", async () => {
	const application = await open("./crowded.tsx", {
		...WINDOW,
		locale: "fr-FR",
		localeSettings: { languages: ["fr-FR", "pt-PT"] },
	});

	expect([application.shows("Aguardando você"), application.shows("+12.480")]).toEqual([true, true]);
});

test("leaves the header to the title in the smallest window, with a long project in the list of its path", async () => {
	const application = await open("./crowded.tsx", { platform: "macos", width: 720, height: 480 });

	await application.press("text:/^Corrigir a sessão/ >> nth=0");
	await application.drag("label:Resize the sidebar", { x: 200 });

	const title = application.layout(
		"text:Corrigir a sessão que expira enquanto a pessoa ainda escreve uma mensagem longa >> nth=1",
	);

	expect(title).toMatchObject({ clipped: false });
	expect(title?.width).toBeGreaterThan(160);

	await application.press("label:Show the rest of the path");
	expect(application.count("role:menuitem[customer-identity-and-access-management]")).toBe(1);
});

for (const colorScheme of ["light", "dark"] as const)
	test(`keeps the mark of what waits at 3 to 1 or more on every row, in ${colorScheme}`, async () => {
		const application = await open("../../src/samples.tsx", { ...WINDOW, colorScheme });
		const { sidebar } = defaultThemes[colorScheme].colors;
		const row = "role:button[Draw the shell on NSH, Waiting for you, now. Application, Claude Code on MacBook Pro]";
		const fill = (selector: string) => application.viewStyle(selector)?.backgroundColor ?? undefined;
		const around = () => over(fill("id:waitingRing"), over(fill(row), sidebar));
		const measure = () => contrast(fill("id:waitingMark") ?? "", around());

		const opened = measure();
		await application.hover("text:Draw the shell on NSH >> nth=0");
		const openedUnderPointer = measure();

		await application.press("text:Run plugins in JavaScript");
		const hovered = measure();
		await application.hover("label:Prompt");
		const atRest = measure();

		await application.touch([{ id: 1, actions: [{ type: "down", target: "text:Draw the shell on NSH >> nth=0" }] }]);
		const pressed = measure();

		for (const measured of [opened, openedUnderPointer, hovered, atRest, pressed]) expect(measured).toBeGreaterThan(3);
	});

test("writes the letter of a project as a capital", async () => {
	const application = await open("./crowded.tsx", WINDOW);

	await application.type("Search sessions", "customer");
	expect([application.shows("text:C"), application.shows("text:c")]).toEqual([true, false]);
});

test("ends the age of a session where the marks of the others end", async () => {
	const application = await open("../../src/samples.tsx", WINDOW);
	const end = (selector: string) => {
		const frame = application.layout(selector);

		return (frame?.x ?? 0) + (frame?.width ?? 0);
	};

	// The ring around the mark that waits reaches 2 points further than the mark.
	expect(end("text:1d")).toBe(end("id:workingMark"));
	expect(end("text:1d")).toBe(end("id:waitingMark"));
});
