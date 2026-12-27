import type { AccessibilityNode, App, OpenOptions } from "nsh/test";

import { expect, open, test } from "nsh/test";

import { defaultThemes } from "../src/themes/theme";
import { contrast } from "./colors";

type WindowOptions = {
	platform?: "macos" | "windows" | "linux" | "ios" | "android";
	width?: number;
	height?: number;
	colorScheme?: "light" | "dark";

	/** A clock that moves only with the steps of the test. */
	clock?: OpenOptions["clock"];
};

function openWindow(options?: WindowOptions): Promise<App> {
	return open("./conversations.tsx", { platform: "macos", width: 1200, height: 780, ...options });
}

/** The views that screen readers find, in the order they read them. */
function readable(node: AccessibilityNode | null): AccessibilityNode[] {
	return node === null ? [] : [node, ...node.children.flatMap(readable)];
}

/** Ends the turn that a message started, for the next one. Right after the message, the button takes no press. */
async function stop(application: App) {
	await application.wait(600);
	await application.press("label:Stop");
	await application.waitFor("label:Send");
}

test("keeps the focus in the composer after Return and after the button, so that the next prompt can be typed", async () => {
	const application = await openWindow();

	await application.press("label:Prompt");
	for (const key of ["o", "n", "e", "enter", "t", "w", "o"]) await application.keyboard.press(key);

	expect([application.value("Prompt"), application.shows("one")]).toEqual(["two", true]);

	await stop(application);
	for (const key of ["tab", "tab", "space", "e", "n", "d"]) await application.keyboard.press(key);

	expect([application.value("Prompt"), application.shows("two")]).toEqual(["end", true]);
});

test("grows the composer with its text up to ten lines, and shrinks it after a message", async () => {
	const application = await openWindow();
	const height = () => application.layout("label:Prompt")?.height ?? 0;
	const line = 20;
	const lines = (count: number) => Array.from({ length: count }, (_, index) => `Line ${index + 1}`).join("\n");

	const oneLine = height();
	await application.paste("Prompt", { text: lines(4) });
	expect(application.value("Prompt")).toBe(lines(4));
	expect(height()).toBe(oneLine + 3 * line);

	await application.clear("Prompt");
	await application.paste("Prompt", { text: lines(30) });
	expect(height()).toBe(oneLine + 9 * line);
	expect(application.layout("label:Send")).toMatchObject({ clipped: false });

	await application.keyboard.press("enter");
	expect([application.value("Prompt"), height()]).toEqual(["", oneLine]);
	expect(application.shows(lines(30))).toBe(true);
});

test("starts a line with Shift+Return and sends all of them with Return", async () => {
	const application = await openWindow();

	await application.press("label:Prompt");
	for (const key of ["a", "shift+enter", "b"]) await application.keyboard.press(key);

	expect(application.value("Prompt")).toBe("a\nb");

	await application.keyboard.press("enter");
	expect([application.value("Prompt"), application.shows("a\nb")]).toEqual(["", true]);
});

// The input of NSH also reports the Return of a key that is held, which a test cannot hold. `submit` is that report alone.
// On a phone it starts a line, because its keyboard has no Shift+Return, and only the button sends.
for (const [platform, written] of [
	["macos", "Go on"],
	["windows", "Go on"],
	["linux", "Go on"],
	["android", "Go on\n"],
] as const)
	test(`does not send with the Return that the input of ${platform} reports`, async () => {
		const application = await openWindow({ platform });

		await application.type("Prompt", "Go on");
		await application.submit("Prompt");
		expect(application.value("Prompt")).toBe(written);
	});

/** Where a text of the transcript is drawn, or nothing while it is out of sight or behind the composer. */
function seen(application: App, text: string): number | undefined {
	const top = application.layout("id:transcript")?.y ?? 0;
	const bottom = application.layout("id:composer")?.y ?? 0;
	const frame = application.layout(`text:${text}`);

	if (!frame || frame.y < top || frame.y + frame.height > bottom) return undefined;

	return frame.y;
}

test("opens a session at its end, and shows each message that is sent", async () => {
	const application = await openWindow();
	expect(seen(application, "Question number 12")).toBeDefined();

	await application.scroll("id:transcript", -600);
	expect(seen(application, "Question number 12")).toBeUndefined();

	await application.type("Prompt", "Go on");
	await application.keyboard.press("enter");
	expect(seen(application, "Go on")).toBeDefined();
});

test("keeps the last message in sight while the composer grows, and a short transcript at the top", async () => {
	const application = await openWindow();

	await application.type("Prompt", "Go on");
	await application.keyboard.press("enter");
	await application.paste("Prompt", { text: "1\n2\n3\n4\n5\n6" });
	expect(seen(application, "Go on")).toBeDefined();

	await application.press("text:Long names >> nth=0");
	expect(application.layout("text:Go.")?.y).toBeLessThan(120);
});

test("comes back to where the person was reading, or to the end that they had reached", async () => {
	const application = await openWindow();
	const visit = async () => {
		await application.press("text:Rich answer >> nth=0");
		await application.press("text:Many turns >> nth=0");
	};

	await application.scroll("id:transcript", -600);
	const place = seen(application, "Question number 8");
	expect(place).toBeDefined();

	await visit();
	expect(seen(application, "Question number 8")).toBe(place);

	await application.scroll("id:transcript", 600);
	await visit();
	expect(seen(application, "Question number 12")).toBeDefined();
});

test("turns the pages of the transcript from the composer, a button and a session, and keeps the draft", async () => {
	const application = await openWindow();

	await application.type("Prompt", "Half a sentence");

	for (const stop of ["composer", "send", "sidebar"]) {
		// The question that was cut at the top is whole at the bottom, over the composer, so the page skips no line.
		await application.keyboard.press("pageup");
		expect([stop, seen(application, "Question number 12")]).toEqual([stop, undefined]);
		expect(seen(application, "Question number 9")).toBeDefined();

		await application.keyboard.press("pagedown");
		expect(seen(application, "Question number 12")).toBeDefined();

		await application.keyboard.press("tab");
	}

	for (let page = 0; page < 5; page += 1) await application.keyboard.press("pageup");

	expect(seen(application, "Question number 1")).toBeDefined();
	expect(application.value("Prompt")).toBe("Half a sentence");
});

test("opens the web page of a link in an answer, and nothing else that an answer names", async () => {
	const application = await openWindow();

	await application.press("text:Rich answer >> nth=0");
	for (const link of ["session", "file", "guide"]) await application.press(`text:${link}`);

	expect(application.openedUrls()).toEqual(["https://example.com/guide"]);
});

test("names who wrote each message, and the code and the tables in it, for screen readers", async () => {
	const application = await openWindow();
	const authors = () =>
		readable(application.accessibility("id:transcript")).flatMap((view) =>
			view.role === "group" && view.label ? [view.label] : [],
		);

	await application.press("text:Rich answer >> nth=0");
	expect(authors()).toEqual(["You", "Pi", "Code", "Table"]);

	await application.setLocaleSettings({ languages: ["pt-BR"] });
	expect(authors()).toEqual(["Você", "Pi", "Código", "Tabela"]);
});

test("keeps the headings of an answer close to the size of its text", async () => {
	const application = await openWindow();

	await application.press("text:Rich answer >> nth=0");

	const heading = (text: string) => {
		const { fontSize, fontWeight } = application.spanStyle(`text:${text}`);

		return [fontSize, fontWeight];
	};

	expect(["First level", "Second level", "Third level"].map(heading)).toEqual([
		[18, 500],
		[16, 500],
		[14, 500],
	]);
});

test("shortens a long name of a model under the composer, and shows it whole in a tooltip", async () => {
	const application = await openWindow({ width: 720, height: 480 });
	const model = "text:Claude Opus 5.5 with a million tokens of context";

	await application.press("text:Long names >> nth=0");
	await application.drag("label:Resize the sidebar", { x: 200 });

	const composer = application.layout("id:composer");
	const name = application.layout(model);
	expect(name?.x).toBeGreaterThan(composer?.x ?? 0);
	expect(name).toMatchObject({ clipped: false });
	expect(application.layout("label:Send")).toMatchObject({ clipped: false });

	expect(application.layout("id:modeMark")).toMatchObject({ clipped: false });

	const label = "Model, effort and permission mode: Claude Opus 5.5 with a million tokens of context, Extra high, Ask";
	await application.hover(model);
	await application.waitFor(`text:${label}`);
});

test("gives text, code, tables and the composer both edges in common, in a wide panel and in the smallest", async () => {
	const application = await openWindow();
	const sides = (selector: string) => {
		const frame = application.layout(selector);

		return frame && [frame.x, frame.x + frame.width];
	};

	await application.press("text:Rich answer >> nth=0");

	expect(application.layout("id:composer")?.width).toBe(720);

	for (const [width, height] of [
		[1200, 780],
		[720, 480],
	]) {
		await application.setViewport(width, height);
		const composer = application.layout("id:composer");
		expect(sides("text:/^A paragraph after them/")).toEqual(sides("id:composer"));

		// The code and the first cell of the table stand in their boxes, the padding and the border away from the edge.
		for (const box of ["text:/The comment of a person/", "text:/^application.src/"])
			expect((application.layout(box)?.x ?? 0) - (composer?.x ?? 0)).toBeLessThan(20);

		// What the person wrote ends at the same edge, and never starts at the other.
		expect(application.layout("text:Show me every part")?.x).toBeGreaterThan((composer?.x ?? 0) + 40);
	}
});

for (const colorScheme of ["light", "dark"] as const)
	test(`draws code at 4.5 to 1 or more, and an alert in the red of the theme, in ${colorScheme}`, async () => {
		const application = await openWindow({ colorScheme });
		const { card, negative, tertiary } = defaultThemes[colorScheme].colors;

		await application.press("text:Rich answer >> nth=0");

		const code = "text:/The comment of a person/ >> text:";
		const colorOf = (part: string) => application.spanStyle(`${code}${part}`).color;

		expect(colorOf("/^.. The comment/")).toBe(`${tertiary}ff`);

		for (const part of ["const >> nth=0", '"forty two"', "filter"])
			expect(contrast(colorOf(part), card)).toBeGreaterThan(4.5);

		expect(application.spanStyle("text:!").color).toBe(`${negative}ff`);
	});

test("sends the word that an input method still composes with the button, and only ends it with Return", async () => {
	const application = await openWindow();

	await application.type("Prompt", "abc");
	await application.compose("Prompt", "hao");
	await application.press("Send");
	expect([application.value("Prompt"), application.shows("abchao")]).toEqual(["", true]);
	await stop(application);

	await application.type("Prompt", "def");
	await application.compose("Prompt", "hao");
	await application.keyboard.press("enter");
	expect(application.value("Prompt")).toBe("defhao");

	await application.keyboard.press("enter");
	expect([application.value("Prompt"), application.shows("defhao")]).toEqual(["", true]);
});

test("leaves the transcript where it is while the keyboard is in the settings", async () => {
	const application = await openWindow();

	await application.press("label:Settings");
	await application.keyboard.press("pageup");
	expect(seen(application, "Question number 12")).toBeDefined();

	await application.window("settings").pressClose();
	await application.keyboard.press("pageup");
	expect(seen(application, "Question number 12")).toBeUndefined();
});

test("lets the transcript pass behind the composer, and takes a press anywhere in that", async () => {
	const application = await openWindow({ height: 480 });

	await application.press("text:Rich answer >> nth=0");

	const composer = application.layout("id:composer");
	const transcript = application.layout("id:transcript");
	expect((transcript?.y ?? 0) + (transcript?.height ?? 0)).toBeGreaterThan(
		(composer?.y ?? 0) + (composer?.height ?? 0),
	);

	await application.press("id:composer", { position: { x: 4, y: 40 } });
	await application.keyboard.press("a");
	expect(application.value("Prompt")).toBe("a");
});

/** The agent of the rich answer asks something, and its card has come to rest. */
async function ask(application: App) {
	await application.host.send("ask", {
		kind: "question",
		identifier: "keep",
		title: "Keep the file?",
		status: "pending",
		input: { type: "confirmation" },
	});

	await application.wait(500);
}

test("follows a request that comes and goes at the end of the transcript, and stays where a person reads further up", async () => {
	const application = await openWindow({ height: 480, clock: {} });
	const last = "text:This removes the file.";
	const bottomOf = (selector: string) => {
		const frame = application.layout(selector);

		return (frame?.y ?? 0) + (frame?.height ?? 0);
	};

	await application.press("text:Rich answer >> nth=0");
	const rest = bottomOf(last);

	await ask(application);
	expect(bottomOf(last)).toBeLessThan(application.layout("id:attachment")?.y ?? 0);

	// Under the last message is now that the agent works on the answer, and nothing once its turn ends.
	// A card takes no answer at first.
	await application.wait(1000);
	await application.press("role:button[No]");
	await application.host.send("endTurn", "rich");
	await application.wait(500);
	expect(bottomOf(last)).toBe(rest);

	await application.scroll("id:transcript", -240);
	const place = bottomOf("text:A task that waits");
	await ask(application);
	expect(bottomOf("text:A task that waits")).toBe(place);

	await application.wait(1000);
	await application.press("role:button[No]");
	await application.wait(500);
	expect(bottomOf("text:A task that waits")).toBe(place);
});

test("takes the presses and the scrolls beside a request, which is narrower than the transcript behind it", async () => {
	const application = await openWindow({ height: 480 });

	await application.press("text:Rich answer >> nth=0");
	await ask(application);
	const card = application.layout("id:attachment");

	// The first column of the table starts before the card does.
	const cell = "text:/^application.src/";
	await application.scroll("id:transcript", -240);
	expect(application.layout(cell)?.x).toBeLessThan(card?.x ?? 0);
	expect(application.layout(cell)?.y).toBeGreaterThan(card?.y ?? 0);
	await application.press("text:application", { position: { x: 4, y: 8 } });
	expect(application.openedUrls()).toEqual(["https://example.com/file"]);
});

// Linux draws no blur, and a composer that lets the transcript through there could not be read. A test without a window
// tells the fill of a view and not its glass or blur.
for (const [platform, fill] of [
	["macos", "80"],
	["windows", "cc"],
	["android", "cc"],
	["linux", "ff"],
] as const)
	test(`lets the transcript through the composer only as far as ${platform} blurs it`, async () => {
		const application = await openWindow({ platform, colorScheme: "dark" });

		expect(application.viewStyle("id:composer")?.backgroundColor).toBe(`${defaultThemes.dark.colors.card}${fill}`);
	});

test("gives the glass of an iPhone no fill, which would not move with it", async () => {
	const application = await openWindow({ platform: "ios", colorScheme: "dark" });

	expect(application.viewStyle("id:composer")?.backgroundColor).toBeUndefined();
});
