import type { AccessibilityNode, App, OpenOptions } from "nsh/test";

import { expect, open, test } from "nsh/test";

const WINDOW: OpenOptions = { platform: "macos", width: 1200, height: 780 };

function readable(node: AccessibilityNode | null): AccessibilityNode[] {
	return node === null ? [] : [node, ...node.children.flatMap(readable)];
}

function names(application: App): string[] {
	return readable(application.accessibility()).map((view) => view.label ?? view.name);
}

/** The tabs in their order, with a mark on the one in front. */
function tabs(application: App): string[] {
	return readable(application.accessibility()).flatMap((view) => {
		if (view.role !== "tab") return [];

		return [view.selected ? `${view.name} *` : view.name];
	});
}

function width(application: App, region: string): number | undefined {
	return application.layout(`id:${region}`)?.width;
}

/** Whether the window shows the sidebar and the panel. */
function sides(application: App): [boolean, boolean] {
	return [names(application).includes("Hide the sidebar"), names(application).includes("Hide the panel")];
}

async function openView(application: App, name: string) {
	await application.press("label:Open a view");
	await application.press(`role:menuitem[${name}]`);
}

/** Opens the panel with these views, each in a tab. */
async function openWith(first: string, ...others: string[]): Promise<App> {
	const application = await open("./window.tsx", WINDOW);

	await application.press("Show the panel");
	await application.press(first);
	for (const name of others) await openView(application, name);

	return application;
}

async function pressKeys(application: App, ...keys: string[]) {
	for (const key of keys) await application.keyboard.press(key);
}

test("has no panel, no button and no command for it while no view is registered", async () => {
	const application = await open("../../src/samples.tsx", WINDOW);

	expect([application.count("id:viewPanel"), application.count("label:Show the panel")]).toEqual([0, 0]);

	await application.keyboard.press("mod+alt+b");
	expect(application.count("id:viewPanel")).toBe(0);

	await application.keyboard.press("mod+k");
	await application.type("Search sessions and commands", "panel");
	expect(application.count("text:Hide the sidebar")).toBe(1);
	expect(application.count("text:Show the panel")).toBe(0);
});

test("opens the only view at once, with the button of the panel and with the +", async () => {
	const application = await open("./one-view.tsx", WINDOW);

	await application.press("Show the panel");
	expect(tabs(application)).toEqual(["Files *"]);

	await application.press("label:Open a view");
	expect(tabs(application)).toEqual(["Files", "Files 2 *"]);
});

test("lists the views in an empty panel and under the +, and gives each tab of one view a state of its own", async () => {
	const application = await open("./window.tsx", WINDOW);

	await application.press("Show the panel");
	expect(tabs(application)).toEqual([]);

	for (const name of ["Files", "Browser", "Simulators and connected devices"])
		expect(application.shows(`text:${name}`)).toBe(true);

	await application.press("Files");
	await application.type("Find a file", "first");
	await openView(application, "Files");
	expect(tabs(application)).toEqual(["Files", "Files 2 *"]);
	expect(application.value("Find a file")).toBe("");

	await application.press("role:tab[Files]");
	expect(tabs(application)).toEqual(["Files *", "Files 2"]);
	expect(names(application).filter((name) => name === "Find a file")).toHaveLength(1);
	expect(application.value("Find a file")).toBe("first");

	// From the field of one view, Tab leaves the panel, past the field of the other. The first four stops are under and in
	// the composer: the button that adds images, the one that stops the turn, the model and the mode.
	await application.press("label:Prompt");
	await pressKeys(application, "tab", "tab", "tab", "tab", "tab", "tab", "tab", "tab", "a", "tab", "tab", "b");
	expect(application.value("Find a file")).toBe("firsta");
	await application.press("role:tab[Files 2]");
	expect(application.value("Find a file")).toBe("");
});

test("shows the keys of the panel on both of its buttons, and none on the button that has no command", async () => {
	const application = await open("./window.tsx", WINDOW);
	const keysOf = async (label: string) => {
		await application.hover("label:Prompt");
		await application.waitUntil(() => !application.texts().includes("⌥⌘B"));
		await application.hover(`label:${label}`);
		await application.waitFor(`text:${label}`);

		return application.texts().filter((text) => text.includes("⌘"));
	};

	expect(await keysOf("Show the panel")).toEqual(["⌥⌘B"]);

	await application.press("Show the panel");
	expect(await keysOf("Hide the panel")).toEqual(["⌥⌘B"]);
	expect(await keysOf("Open a view")).toEqual([]);
});

test("closes a tab and brings the next one to the front, and closes the panel with the last", async () => {
	const application = await openWith("Files", "Browser", "Files");

	await application.press("role:tab[Browser]");
	await application.press("label:Close Browser");
	expect(tabs(application)).toEqual(["Files", "Files 2 *"]);

	await application.press("label:Close Files");
	expect(tabs(application)).toEqual(["Files 2 *"]);

	await application.press("label:Close Files 2");
	expect([sides(application), width(application, "viewPanel")]).toEqual([[true, false], undefined]);

	await application.press("Show the panel");
	expect(application.shows("Choose a view to open.")).toBe(true);
});

test("keeps the panel and the tabs of each session, and one width for all", async () => {
	const application = await openWith("Files", "Browser");

	await application.press("role:tab[Files]");
	await application.type("Find a file", "shell");
	await application.drag("label:Resize the panel", { x: -60 });

	await application.press("Update the threat model");
	expect(sides(application)).toEqual([true, false]);
	expect(names(application)).not.toContain("Find a file");

	await application.press("Show the panel");
	await application.press("Files >> nth=0");
	expect(application.shows("Files of Update the threat model")).toBe(true);
	expect([tabs(application), width(application, "viewPanel")]).toEqual([["Files *"], 500]);

	await application.type("Prompt", "Go on");
	await application.press("Send");
	expect(application.shows("Files of Update the threat model")).toBe(true);

	await application.press("text:Draw the shell on NSH");
	expect([tabs(application), width(application, "viewPanel")]).toEqual([["Files *", "Browser"], 500]);
	expect(application.shows("Files of Draw the shell on NSH")).toBe(true);
	expect(application.value("Find a file")).toBe("shell");
});

test("keeps the views of every session while a new session is in front, without a panel for that", async () => {
	const application = await openWith("Files");

	await application.type("Find a file", "shell");
	await application.press("Run plugins in JavaScript");
	await application.press("Show the panel");
	await application.press("Files >> nth=0");
	await application.type("Find a file", "runner");

	await application.keyboard.press("mod+n");
	expect(sides(application)).toEqual([true, false]);
	expect(application.count("label:Show the panel")).toBe(0);
	expect(names(application)).not.toContain("Find a file");

	// The keyboard was in the view, and is now in the composer of the new session.
	await application.keyboard.press("a");
	expect(application.value("Prompt")).toBe("a");

	await application.keyboard.press("mod+alt+b");
	expect(sides(application)).toEqual([true, false]);

	for (const [session, search] of [
		["Run plugins in JavaScript", "runner"],
		["Draw the shell on NSH", "shell"],
	]) {
		await application.press(`text:${session}`);
		expect([sides(application), application.value("Find a file")]).toEqual([[true, true], search]);
	}
});

test("keeps the panel and its tab while the only view is away, and says so", async () => {
	const application = await open("./restarting-view.tsx", WINDOW);

	await application.press("Show the panel");
	await application.press("Restart the notes");
	expect([tabs(application), sides(application)]).toEqual([["Notes *"], [true, true]]);
	expect(application.shows("This view is not available. It comes back when its plugin runs again.")).toBe(true);
	expect(application.count("label:Open a view")).toBe(0);

	await application.waitFor("text:Restart the notes");
	expect([tabs(application), application.count("label:Open a view")]).toEqual([["Notes *"], 1]);

	// Without a tab to keep, the panel goes with the view.
	await application.press("Restart the notes");
	await application.press("label:Close Notes");
	expect([sides(application), application.count("label:Show the panel")]).toEqual([[true, false], 0]);

	await application.waitFor("label:Show the panel");
});

test("says that a view went away, and shows it again when it comes back", async () => {
	const application = await openWith("Browser", "Simulators and connected devices");

	await application.press("Stop the browser");
	await application.press("role:tab[Browser]");
	expect(application.shows("This view is not available. It comes back when its plugin runs again.")).toBe(true);
	expect(application.shows("A page")).toBe(false);

	await application.press("role:tab[Simulators and connected devices]");
	await application.press("Run the browser");
	await application.press("role:tab[Browser]");
	expect(application.shows("A page")).toBe(true);
});

test("opens, chooses and closes tabs by keyboard, which never loses its place", async () => {
	const application = await open("./window.tsx", WINDOW);

	// From the prompt, the stops are the four of the composer, the +, the button that hides the panel and the first view.
	await application.press("Show the panel");
	await application.press("label:Prompt");
	await pressKeys(application, "tab", "tab", "tab", "tab", "tab", "tab", "tab", "enter");
	expect(tabs(application)).toEqual(["Files *"]);

	// The keyboard is on the new tab, and the + is the next stop.
	await pressKeys(application, "tab", "space", "down", "enter");
	expect(tabs(application)).toEqual(["Files", "Browser *"]);

	await pressKeys(application, "left");
	expect(tabs(application)).toEqual(["Files *", "Browser"]);

	await pressKeys(application, "end", "backspace");
	expect(tabs(application)).toEqual(["Files *"]);

	await pressKeys(application, "delete");
	expect(sides(application)).toEqual([true, false]);

	// Now it is on the button that shows the panel, then on the one that hides it, and back.
	await pressKeys(application, "space");
	expect(sides(application)).toEqual([true, true]);
	await pressKeys(application, "space");
	expect(sides(application)).toEqual([true, false]);
});

test("closes the tab in front with Command+W from anywhere in the window, and leaves the keyboard where it was", async () => {
	const application = await openWith("Files", "Browser", "Files");

	await application.press("label:Prompt");
	await pressKeys(application, "a", "mod+w", "b");
	expect([tabs(application), application.value("Prompt")]).toEqual([["Files", "Browser *"], "ab"]);

	await application.press("label:Search sessions");
	await pressKeys(application, "mod+w", "c");
	expect([tabs(application), application.value("Search sessions")]).toEqual([["Files *"], "c"]);

	await pressKeys(application, "mod+w", "d");
	expect([tabs(application), sides(application)]).toEqual([[], [true, false]]);
	expect([application.value("Search sessions"), application.value("Prompt")]).toEqual(["cd", "ab"]);
});

test("moves the keyboard from what Command+W closes in the panel to the next tab, and then to the button", async () => {
	const application = await openWith("Browser", "Files", "Files");

	// From the field in the view, the keyboard goes to the tab that comes to the front, whose arrows change it.
	await application.type("Find a file", "a");
	await pressKeys(application, "mod+w");
	expect(tabs(application)).toEqual(["Browser", "Files *"]);
	await pressKeys(application, "left");
	expect(tabs(application)).toEqual(["Browser *", "Files"]);

	// From a tab.
	await pressKeys(application, "mod+w");
	expect(tabs(application)).toEqual(["Files *"]);

	// The command center only borrows the keyboard.
	for (const view of ["Browser", "Files"]) await openView(application, view);
	await application.type("Find a file", "a");
	await pressKeys(application, "mod+k");
	await application.type("Search sessions and commands", "close the tab");
	await pressKeys(application, "enter");
	expect(tabs(application)).toEqual(["Files", "Browser *"]);
	await pressKeys(application, "delete");
	expect(tabs(application)).toEqual(["Files *"]);

	// With the last tab the panel closes, and the keyboard is on the button that shows it.
	await application.type("Find a file", "b");
	await pressKeys(application, "mod+w");
	expect(sides(application)).toEqual([true, false]);
	await pressKeys(application, "space");
	expect(sides(application)).toEqual([true, true]);
});

test("closes a tab from the command center, and shows its keys on the cross of the tab in front alone", async () => {
	const application = await openWith("Files", "Browser");
	const keysOf = async (label: string) => {
		await application.hover("label:Prompt");
		await application.waitUntil(() => !application.texts().includes("⌘W"));
		await application.hover(`label:${label}`);
		await application.waitFor(`text:${label}`);

		return application.texts().filter((text) => text.includes("⌘"));
	};

	expect(await keysOf("Close Browser")).toEqual(["⌘W"]);
	expect(await keysOf("Close Files")).toEqual([]);

	await application.type("Prompt", "a");
	await application.keyboard.press("mod+k");
	await application.type("Search sessions and commands", "close the tab");
	await pressKeys(application, "enter", "b");
	expect([tabs(application), application.value("Prompt")]).toEqual([["Files *"], "ab"]);

	// Without a tab in the panel there is nothing to close.
	await application.keyboard.press("mod+w");
	await application.keyboard.press("mod+k");
	await application.type("Search sessions and commands", "close the tab");
	expect(application.count("role:option")).toBe(0);
});

test("closes the window with Command+W while the panel shows no tab, and no tab behind the settings", async () => {
	const application = await openWith("Files");
	const isOpen = (window: string) => application.window(window).state()?.visible === true;

	// Without a real window, nothing closes that of the settings by its keys. window.test.tsx has that.
	await application.press("label:Settings");
	await application.keyboard.press("mod+w");
	await application.window("settings").pressClose();
	expect([isOpen("main"), isOpen("settings"), tabs(application)]).toEqual([true, false, ["Files *"]]);

	// The tabs of a closed panel are out of sight, so the keys belong to the window.
	await application.press("Hide the panel");
	await application.keyboard.press("mod+w");
	expect(isOpen("main")).toBe(false);
});

test("gives the caret back to the composer after a press that hides or shows the panel", async () => {
	const application = await openWith("Files");

	await application.type("Prompt", "a");
	await application.press("Hide the panel");
	await pressKeys(application, "b");
	await application.press("Show the panel");
	await pressKeys(application, "c");
	expect(application.value("Prompt")).toBe("abc");

	// Also when the panel that closes had it.
	await application.type("Find a file", "d");
	await application.press("Hide the panel");
	await pressKeys(application, "e");
	expect([application.value("Prompt"), sides(application)]).toEqual(["abce", [true, false]]);

	// The cross of the last tab hides the panel too.
	await application.press("Show the panel");
	await application.type("Find a file", "f");
	await application.press("label:Close Files");
	await pressKeys(application, "g");
	expect([application.value("Prompt"), sides(application)]).toEqual(["abceg", [true, false]]);
});

test("closes no tab with a Delete that belongs to a text", async () => {
	const application = await openWith("Files");

	await application.type("Find a file", "ab");
	await application.keyboard.press("backspace");
	expect([application.value("Find a file"), tabs(application)]).toEqual(["a", ["Files *"]]);
});

for (const panelWidth of [320, 440])
	test(`scrolls the tabs that do not fit in ${panelWidth} points, beside buttons that stay`, async () => {
		const names = Array.from({ length: 11 }, (_, index) => (index % 2 === 0 ? "Browser" : "Files"));
		const application = await openWith("Simulators and connected devices", ...names);
		const inView = (selector: string) => {
			const frame = application.layout(selector);

			return frame !== null && frame.x >= 1200 - panelWidth && frame.x + frame.width <= plus().x;
		};
		const plus = () => application.layout("label:Open a view") ?? { x: 0, width: 0 };
		const long = "role:tab[Simulators and connected devices]";

		await application.drag("label:Resize the panel", { x: 440 - panelWidth });
		await application.waitUntil(() => inView("role:tab[Browser 6]"));
		expect(width(application, "viewPanel")).toBe(panelWidth);
		expect([plus().x, application.layout("label:Hide the panel")?.x]).toEqual([1132, 1164]);
		expect(inView(long)).toBe(false);

		await application.press("role:tab[Browser 6]");
		await application.keyboard.press("mod+k");
		await application.keyboard.press("escape");
		await application.wheel("role:tab[Browser 6]", { x: -4000 });
		await application.waitUntil(() => inView(long));

		await application.press(long);
		expect(application.layout(long)).toMatchObject({ width: 160 });
	});

test("shows only the side that opened last in a window without room for both, and both again with room", async () => {
	const application = await openWith("Files");

	await application.setViewport(860, 600);
	expect([sides(application), width(application, "sidebar"), width(application, "viewPanel")]).toEqual([
		[true, true],
		220,
		320,
	]);

	await application.setViewport(720, 480);
	expect(sides(application)).toEqual([false, true]);
	expect(application.layout("label:Prompt")).toMatchObject({ clipped: false });

	await application.press("Show the sidebar");
	expect(sides(application)).toEqual([true, false]);
	await application.press("Show the panel");
	expect(sides(application)).toEqual([false, true]);

	await application.keyboard.press("mod+b");
	expect(sides(application)).toEqual([true, false]);
	await application.keyboard.press("mod+alt+b");
	expect(sides(application)).toEqual([false, true]);
	await application.keyboard.press("mod+alt+b");
	expect(sides(application)).toEqual([true, false]);

	await application.keyboard.press("mod+alt+b");
	await application.setViewport(1200, 780);
	expect([sides(application), width(application, "sidebar"), width(application, "viewPanel")]).toEqual([
		[true, true],
		300,
		440,
	]);
});

test("narrows the panel to its smallest width before the conversation, in a window that gets smaller", async () => {
	const application = await openWith("Files");
	const columns = () => ["sidebar", "panelHeader", "viewPanel"].map((region) => width(application, region));

	for (const [windowWidth, sidebar, header, panel] of [
		[1440, 300, 696, 440],
		[1200, 300, 456, 440],
		[1140, 300, 456, 380],
		[1080, 300, 456, 320],
		[1000, 300, 376, 320],
		[860, 220, 316, 320],
		[720, undefined, 389, 320],
		[1200, 300, 456, 440],
	]) {
		await application.setViewport(windowWidth ?? 0, 600);
		expect([windowWidth, ...columns()]).toEqual([windowWidth, sidebar, header, panel]);
	}

	// A sidebar that takes more of the window leaves less for the panel first, also during its drag.
	await application.drag("label:Resize the sidebar", { x: 60 });
	expect(columns()).toEqual([360, 456, 380]);
	await application.dragAndHold("label:Resize the sidebar", { x: 40 });
	expect(columns()).toEqual([400, 456, 340]);
	await application.drop();

	await application.press("Hide the sidebar");
	await application.setViewport(860, 600);
	expect(columns()).toEqual([undefined, 449, 400]);
});

test("keeps the panel as wide as the person drags it, and gives back in a small window what that took", async () => {
	const application = await openWith("Files");
	const columns = () => ["sidebar", "panelHeader", "viewPanel"].map((region) => width(application, region));
	const edge = "label:Resize the panel";

	await application.drag(edge, { x: -120 });
	expect(columns()).toEqual([300, 336, 560]);

	// The person chose 338 points for the conversation, so it keeps them while the panel can get narrower.
	for (const [windowWidth, sidebar, header, panel] of [
		[1100, 300, 336, 460],
		[900, 260, 316, 320],
		[1200, 300, 336, 560],
	]) {
		await application.setViewport(windowWidth, 600);
		expect(columns()).toEqual([sidebar, header, panel]);
	}

	// A drag takes the edge from where it is drawn, also where the window made the panel narrower.
	await application.setViewport(1100, 600);
	await application.drag(edge, { x: 40 });
	expect(columns()).toEqual([300, 376, 420]);

	await application.press(edge);
	await application.press(edge);
	expect(columns()).toEqual([300, 456, 340]);
	await application.setViewport(1200, 600);
	expect(columns()).toEqual([300, 456, 440]);
});

for (const reducedMotion of [false, true])
	test(`gives the small window to one side at a time, ${reducedMotion ? "with less" : "with"} motion`, async () => {
		const application = await open("./window.tsx", { ...WINDOW, width: 720, height: 480, reducedMotion });
		const columns = () => ["sidebar", "panelHeader", "viewPanel"].map((region) => width(application, region));

		await application.press("Show the panel");
		await application.press("Files");
		await application.press("Show the sidebar");
		await application.wait(20);

		// The side that makes room leaves it at once. A fade in its place would squeeze the conversation between both.
		const [, during] = columns();
		await application.wait(1000);
		expect([during, columns()]).toEqual([409, [300, 409, undefined]]);
	});

test("speaks Portuguese", async () => {
	const application = await open("./window.tsx", { ...WINDOW, locale: "pt-BR" });

	await application.press("Mostrar o painel");
	expect(application.shows("Escolha uma visualização para abrir.")).toBe(true);

	for (const name of ["Ocultar o painel", "Redimensionar o painel", "Abrir uma visualização"])
		expect(names(application)).toContain(name);
});
