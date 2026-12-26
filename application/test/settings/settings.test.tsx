import type { Preferences } from "../../src/preferences/preferences";
import type { Theme, ThemeKind } from "../../src/themes/theme";
import type { Bounds } from "nsh";
import type { AccessibilityNode, App, OpenOptions } from "nsh/test";

import { expect, open, test } from "nsh/test";

import { bundledThemes } from "../../src/themes/bundled";
import { defaultThemes } from "../../src/themes/theme";
import { contrast, over } from "../colors";

const { dark, light } = defaultThemes;

const DESKTOP: OpenOptions = { platform: "macos", width: 1200, height: 780 };

/** A dark theme of a plugin, and the identifier that a choice of it keeps. */
const night = {
	identifier: "night-themes/themes/night.json",
	theme: { ...dark, name: "Night", colors: { ...dark.colors, background: "#241a10", tertiary: "#c0a080" } },
};

const { muted: _, ...withoutMuted } = dark.colors;

/** A theme of the same plugin that lacks a token. */
const broken = {
	identifier: "night-themes/themes/broken.json",
	theme: { ...dark, name: "Broken", colors: withoutMuted },
};

/** The preferences that the application keeps. */
function saved(application: App) {
	return JSON.parse(application.storage()["preferences/Default"]) as Preferences;
}

/** The appearance and the name of a button that the first frame had. */
function firstFrame(application: App) {
	return JSON.parse(application.storage().firstFrame) as string[];
}

/** Opens the application as after it was closed: with what it kept, in a system that is light and speaks English. */
function reopen(application: App): Promise<App> {
	return open("./window.tsx", { ...DESKTOP, storage: application.storage() });
}

function withPreferences(preferences: string, colorScheme: ThemeKind = "light"): Promise<App> {
	return open("./window.tsx", { ...DESKTOP, colorScheme, storage: { "preferences/Default": preferences } });
}

/** The color of the token `tertiary`, which tells the themes apart. */
function look(application: App) {
	return application.spanStyle("text:Settled").color;
}

/** What screen readers find in the settings. */
function nodes(application: App): AccessibilityNode[] {
	const list = (node: AccessibilityNode): AccessibilityNode[] => [node, ...node.children.flatMap(list)];

	// A window of a desktop has no role, and the dialog of a phone has.
	const settings = application.accessibility("id:settings") ?? application.accessibility("role:dialog");

	return (settings?.children ?? []).flatMap(list);
}

/** The same as a line for each control, with its state. */
function controls(application: App): string[] {
	return nodes(application).map(({ role, label, name, value, checked, selected }) =>
		[role, label ?? name, value, checked === "true" || selected ? "on" : undefined].filter(Boolean).join(" "),
	);
}

function place(application: App, selector: string) {
	const layout = application.layout(selector);

	if (!layout) throw new Error(`${selector} is not on screen.`);

	return layout;
}

/** Opens the settings with their button, and then the page Appearance. */
async function openAppearance(application: App) {
	await application.press("label:Settings");
	await application.press("role:tab[Appearance]");
}

const isOpen = (application: App) => application.windowIds().includes("settings");

/** Whether the keyboard is in the window of the settings. */
const isInFront = (application: App) => application.window("settings").state()?.focused === true;

function boundsOf(application: App, window: string): Bounds {
	const state = application.window(window).state();

	if (!state) throw new Error(`The window ${window} is not open.`);

	return state.bounds;
}

/** Opens the application as after its windows were left at these places. */
function openAt(places: Partial<Record<"main" | "settings", Bounds>>): Promise<App> {
	const storage = Object.fromEntries(
		Object.entries(places).map(([window, bounds]) => [
			`nsh.window:${window}`,
			JSON.stringify({ mode: "normal", bounds }),
		]),
	);

	return open("./window.tsx", { platform: "macos", storage });
}

/** The middle of a window on the screen, twice, so that it is a whole number. */
function middle({ origin, size }: Bounds) {
	return { left: 2 * origin.x + size.width, top: 2 * origin.y + size.height };
}

for (const [entry, ask] of Object.entries({
	"the shortcut": (application: App) => application.keyboard.press("mod+,"),
	"the button": (application: App) => application.press("label:Settings"),
	"the command center": async (application: App) => {
		await application.keyboard.press("mod+k");
		await application.type("Search sessions and commands", "theme");
		await application.keyboard.press("enter");
	},
}))
	test(`opens one window with ${entry}, and brings it back to the front on its page`, async () => {
		const application = await open("./window.tsx", DESKTOP);

		await ask(application);
		expect([application.windowIds(), isInFront(application)]).toEqual([["main", "settings"], true]);
		expect(application.count("label:Search sessions and commands")).toBe(0);

		await application.press("role:tab[Appearance]");
		await application.press("label:Prompt");
		expect(isInFront(application)).toBe(false);

		await ask(application);
		expect([application.windowIds(), isInFront(application)]).toEqual([["main", "settings"], true]);
		expect(application.count("role:tabpanel[Appearance]")).toBe(1);
	});

test("gives the keyboard back to the main window when it closes, and opens at its first page again", async () => {
	const application = await open("./window.tsx", DESKTOP);

	await application.keyboard.press("mod+,");
	await application.keyboard.press("down");
	await application.window("settings").pressClose();
	expect([isOpen(application), application.window("main").state()?.focused]).toEqual([false, true]);

	await application.keyboard.press("mod+,");
	expect([isInFront(application), application.count("role:tabpanel[General]")]).toEqual([true, 1]);
});

test("closes with the main window, which hides, and stays closed as that comes back", async () => {
	const application = await open("./window.tsx", DESKTOP);

	await application.keyboard.press("mod+,");
	await application.window("main").pressClose();
	expect([isOpen(application), application.window("main").state()?.visible]).toEqual([false, false]);

	await application.reopen();
	expect([isOpen(application), application.window("main").state()?.visible]).toEqual([false, true]);
});

test("keeps its keys to itself, and leaves the main window as it is", async () => {
	const application = await open("../views/window.tsx", DESKTOP);
	const main = () => application.texts().filter((text) => text !== "Settings");
	const before = main();

	await application.press("label:Settings");
	const opened = main();

	for (const keys of ["mod+k", "mod+b", "mod+alt+b", "mod+n", "pageup", "escape"])
		await application.keyboard.press(keys);

	expect([main(), isInFront(application)]).toEqual([opened, true]);

	await application.window("settings").pressClose();
	expect(main()).toEqual(before);

	await application.keyboard.press("mod+b");
	expect(application.count("label:Show the sidebar")).toBe(1);
});

test("leaves the main window usable, and stays open for a session, a new one and a link", async () => {
	const application = await open("./window.tsx", DESKTOP);
	await application.press("label:Settings");

	await application.press("text:Run plugins in JavaScript");
	await application.keyboard.press("mod+n");
	expect(application.shows("text:New session")).toBe(true);

	await application.keyboard.press("mod+,");
	await application.openWithUrl("jade://session/runner");
	expect([isOpen(application), application.shows("text:Start with the runner.")]).toEqual([true, true]);

	// What the link opened is in front.
	expect(isInFront(application)).toBe(false);
});

for (const [left, top, width, height] of [
	[0, 0, 1200, 780],
	[60, 40, 720, 480],
	[200, 100, 905, 705],
] as const)
	test(`opens over the middle of a main window of ${width} by ${height}, at 80% of its size`, async () => {
		const main = { origin: { x: left, y: top }, size: { width, height } };
		const application = await openAt({ main });
		await application.press("label:Settings");

		const settings = boundsOf(application, "settings");
		expect(settings.size).toEqual({ width: 0.8 * width, height: 0.8 * height });

		// A window stands on whole points.
		expect(Math.abs(middle(settings).left - middle(main).left)).toBeLessThanOrEqual(1);
		expect(Math.abs(middle(settings).top - middle(main).top)).toBeLessThanOrEqual(1);
	});

test("opens again where the person left it, also after the application closed", async () => {
	const settings = { origin: { x: 300, y: 200 }, size: { width: 700, height: 500 } };
	const application = await openAt({ settings });

	await application.press("label:Settings");
	expect(boundsOf(application, "settings")).toEqual(settings);

	await application.setViewport(800, 600);
	await application.waitUntil(() => application.storage()["nsh.window:settings"].includes("800"));
	await application.window("settings").pressClose();
	await application.keyboard.press("mod+,");
	expect(boundsOf(application, "settings").size).toEqual({ width: 800, height: 600 });
});

test("names every control", async () => {
	const application = await open("./window.tsx", DESKTOP);

	await application.keyboard.press("mod+,");
	expect(controls(application)).toEqual([
		"group Back and forward",
		"button Back",
		"button Forward",
		"Search settings",
		"tablist Settings",
		"tab General on",
		"tab Appearance",
		"tab Notifications",
		"tab Projects",
		"tab Plugins",
		"tab Host",
		"tabpanel General",
		"navigation Path",
		"header General",
		"header Interface",
		"combobox Application language System",
		"header Start",
		"switch Open Jade at login",
	]);

	await application.keyboard.press("down");
	expect(controls(application).slice(5)).toEqual([
		"tab General",
		"tab Appearance on",
		"tab Notifications",
		"tab Projects",
		"tab Plugins",
		"tab Host",
		"tabpanel Appearance",
		"navigation Path",
		"header Appearance",
		"header Colors",
		"radiogroup Mode",
		"radio System on",
		"radio Light",
		"radio Dark",
		"combobox Light theme Jade Light",
		"combobox Dark theme Jade Dark",
	]);
});

test("says when macOS does not take the start at login, and leaves the switch as it was", async () => {
	const application = await open("./window.tsx", DESKTOP);

	// Only a package can open at login, so the system refuses it here.
	await application.press("label:Settings");
	await application.press("label:Open Jade at login");
	expect(application.shows("text:/^macOS did not take the change/")).toBe(true);
	expect(application.accessibility("role:switch")?.checked).toBe("false");
});

test("changes the appearance at once, and opens in it again", async () => {
	const application = await open("./window.tsx", DESKTOP);
	expect(look(application)).toBe(`${light.colors.tertiary}ff`);

	await openAppearance(application);
	await application.press("text:Dark");
	expect(look(application)).toBe(`${dark.colors.tertiary}ff`);

	const again = await reopen(application);
	expect(firstFrame(again)).toEqual(["dark", "Hide the sidebar"]);
	expect(look(again)).toBe(`${dark.colors.tertiary}ff`);
});

test("follows the appearance of the system until the person picks one", async () => {
	const application = await open("./window.tsx", DESKTOP);

	await application.setColorScheme("dark");
	expect(look(application)).toBe(`${dark.colors.tertiary}ff`);

	await openAppearance(application);
	await application.press("text:Light");
	expect(look(application)).toBe(`${light.colors.tertiary}ff`);

	await application.setColorScheme("light");
	await application.setColorScheme("dark");
	expect(look(application)).toBe(`${light.colors.tertiary}ff`);

	await application.press("text:System");
	expect(look(application)).toBe(`${dark.colors.tertiary}ff`);
});

test("follows the system after the person goes back to it, also when it changed in between", async () => {
	const application = await open("./window.tsx", { ...DESKTOP, colorScheme: "dark" });
	const tertiary = (theme: typeof dark) => `${theme.colors.tertiary}ff`;

	await openAppearance(application);
	await application.press("text:Light");
	await application.press("text:System");
	expect(look(application)).toBe(tertiary(dark));

	await application.wait(1100);
	await application.setColorScheme("light");
	expect(look(application)).toBe(tertiary(light));

	await application.press("text:Dark");
	await application.setColorScheme("dark");
	await application.setColorScheme("light");
	await application.press("text:System");
	await application.wait(1100);
	expect(look(application)).toBe(tertiary(light));

	// The person can pick again before the application follows the system.
	await application.press("text:Dark");
	await application.press("text:System");
	await application.press("text:Dark");
	await application.wait(1100);
	expect(look(application)).toBe(tertiary(dark));
});

test("asks the system for its appearance when the person goes back to it", async () => {
	const application = await open("./dark-system.tsx", {
		...DESKTOP,
		storage: { "preferences/Default": JSON.stringify({ mode: "light" }) },
	});

	await openAppearance(application);
	await application.press("text:System");
	expect(look(application)).toBe(`${dark.colors.tertiary}ff`);
});

test("keeps the title of a choice in its place as the list opens over it", async () => {
	const application = await open("./window.tsx", DESKTOP);
	await application.press("label:Settings");

	const start = application.layout("text:System")?.x ?? 0;
	expect(start).toBeGreaterThan(0);

	await application.press("label:Application language");
	expect([0, 1].map((index) => application.layout(`text:System >> nth=${index}`)?.x)).toEqual([start, start]);
});

test("keeps a language that the person chose, whatever the one of the system", async () => {
	const chosen = await withPreferences(JSON.stringify({ language: "pt-BR" }));
	expect(firstFrame(chosen)).toEqual(["light", "Ocultar a barra lateral"]);

	const european = await open("./window.tsx", {
		...DESKTOP,
		locale: "pt-PT",
		storage: { "preferences/Default": JSON.stringify({ language: "en" }) },
	});

	expect(firstFrame(european)).toEqual(["light", "Hide the sidebar"]);
});

test("changes every text at once with the language, which has its own name, and speaks it again", async () => {
	const application = await open("./window.tsx", DESKTOP);

	await application.press("label:Settings");
	await application.press("label:Application language");

	for (const name of ["System", "English", "Português (Brasil)"]) expect(application.shows(name)).toBe(true);

	await application.press("text:Português (Brasil)");

	for (const text of ["Encerradas", "Configurações", "Idioma do aplicativo"])
		expect(application.shows(text)).toBe(true);

	expect(application.shows("Settled")).toBe(false);

	const again = await reopen(application);
	expect(firstFrame(again)).toEqual(["light", "Ocultar a barra lateral"]);

	await again.press("label:Configurações");
	await again.press("label:Idioma do aplicativo");
	await again.press("text:Sistema");
	expect(again.shows("Settled")).toBe(true);
});

for (const preferences of ["{", "null", "7", '"dark"', '{ "mode": "pink", "themes": null, "language": "tlh" }'])
	test(`opens with the defaults when the saved preferences are ${preferences}`, async () => {
		const application = await withPreferences(preferences);
		expect(firstFrame(application)).toEqual(["light", "Hide the sidebar"]);

		await openAppearance(application);
		await application.press("text:Dark");
		expect(saved(application)).toMatchObject({ mode: "dark", language: "system" });
	});

test("keeps what can be used of preferences that are partly unreadable", async () => {
	const application = await withPreferences('{ "mode": "dark", "themes": 7, "language": ["en"] }');

	expect(firstFrame(application)).toEqual(["dark", "Hide the sidebar"]);
});

test("offers the themes of plugins, draws the one that is picked and falls back while it is gone", async () => {
	const application = await open("./window.tsx", { ...DESKTOP, colorScheme: "dark" });

	await application.host.send("theme", night);
	await application.host.send("theme", broken);
	await openAppearance(application);
	await application.press("label:Dark theme");
	expect(["Night", "Broken"].map((name) => application.shows(name))).toEqual([true, false]);
	await application.press("text:Night");
	expect(look(application)).toBe("#c0a080ff");

	const again = await open("./window.tsx", { ...DESKTOP, colorScheme: "dark", storage: application.storage() });
	expect(look(again)).toBe(`${dark.colors.tertiary}ff`);

	await openAppearance(again);
	expect(again.shows("text:Jade Dark")).toBe(true);
	await again.press("text:Dark");
	expect(saved(again)).toMatchObject({ themes: { dark: night.identifier } });

	await again.host.send("theme", night);
	expect(look(again)).toBe("#c0a080ff");

	await again.host.send("remove");
	expect(look(again)).toBe(`${dark.colors.tertiary}ff`);
});

test("draws a theme that comes with the application, and keeps it for the next start", async () => {
	const mocha = bundledThemes.dark.find(({ theme }) => theme.name === "Catppuccin Mocha")!;
	const application = await open("./window.tsx", { ...DESKTOP, colorScheme: "dark" });

	await openAppearance(application);
	await application.press("label:Dark theme");
	await application.press("text:Catppuccin Mocha");
	expect(look(application)).toBe(`${mocha.theme.colors.tertiary}ff`);
	expect(saved(application)).toMatchObject({ themes: { dark: "jade-themes/themes/catppuccin-mocha.json" } });

	const again = await open("./window.tsx", { ...DESKTOP, colorScheme: "dark", storage: application.storage() });
	expect(look(again)).toBe(`${mocha.theme.colors.tertiary}ff`);
});

test("shows the colors of each theme in the list before one is picked, and those of the picked one in the button", async () => {
	const application = await open("./window.tsx", { ...DESKTOP, colorScheme: "dark" });
	await openAppearance(application);

	const swatches = () =>
		Array.from(
			{ length: application.count("id:themeSwatch") },
			(_, index) => application.viewStyle(`id:themeSwatch >> nth=${index}`)?.backgroundColor,
		);

	const [day, dusk] = [light, dark].map(({ colors }) => `${colors.background}ff`);
	expect(swatches()).toEqual([day, dusk]);

	await application.press("label:Dark theme");
	expect(swatches()).toEqual([day, dusk, ...bundledThemes.dark.map(({ theme }) => `${theme.colors.background}ff`)]);

	// The first letter goes to a theme.
	await application.keyboard.press("n");
	await application.keyboard.press("enter");
	const nord = bundledThemes.dark.find(({ theme }) => theme.name === "Nord")!;
	expect(swatches()).toEqual([day, `${nord.theme.colors.background}ff`]);
});

test("shows a registered page after its own, and the first one when it goes", async () => {
	const application = await open("./window.tsx", DESKTOP);
	await application.press("label:Settings");

	await application.host.send("page");
	expect(controls(application).slice(5, 12)).toEqual([
		"tab General on",
		"tab Appearance",
		"tab Notifications",
		"tab Projects",
		"tab Plugins",
		"tab Host",
		"tab Weather",
	]);

	await application.keyboard.press("up");
	expect(application.shows("text:Forecast")).toBe(true);

	await application.host.send("remove");
	expect(application.shows("text:Forecast")).toBe(false);
	expect(controls(application).slice(5, 12)).toEqual([
		"tab General on",
		"tab Appearance",
		"tab Notifications",
		"tab Projects",
		"tab Plugins",
		"tab Host",
		"tabpanel General",
	]);
});

test("tells screen readers what a setting does, after its name", async () => {
	const application = await open("./window.tsx", DESKTOP);
	await application.host.send("theme", night);
	await openAppearance(application);

	const descriptions = Object.fromEntries(nodes(application).map(({ name, description }) => [name, description]));
	expect(descriptions).toMatchObject({
		System: "With System, Jade turns light or dark with your device.",
		"Dark theme": "Used in dark mode.",
	});

	// The sentence is about System, so the other modes do without it.
	expect([descriptions.Light, descriptions.Dark]).toEqual([undefined, undefined]);
});

for (const [width, height, beside] of [
	[1200, 780, true],
	[720, 480, false],
] as const)
	test(`lines the settings up with the heading at ${width} points, with each control ${beside ? "beside" : "under"} its texts`, async () => {
		const application = await open("./window.tsx", { ...DESKTOP, width, height });
		await openAppearance(application);

		const heading = place(application, "text:Colors");

		for (const [kind, name] of [
			["light", "Light theme"],
			["dark", "Dark theme"],
		]) {
			const title = place(application, `text:${name}`);
			const description = place(application, `text:Used in ${kind} mode.`);
			const control = place(application, `label:${name}`);
			expect([title.x, description.x]).toEqual([heading.x, heading.x]);

			if (!beside) {
				expect(control.x).toBe(heading.x);
				expect(control.y).toBeGreaterThan(description.y + description.height);
				continue;
			}

			const middleOfTexts = (title.y + description.y + description.height) / 2;
			expect(control.x).toBeGreaterThan(description.x + description.width);
			expect(Math.abs(control.y + control.height / 2 - middleOfTexts)).toBeLessThan(1);
		}
	});

/** The radius of each corner of every setting: top left, top right, bottom right, bottom left. */
const corners = (application: App) =>
	Array.from({ length: application.count("id:setting") }, (_, index) =>
		application.viewStyle(`id:setting >> nth=${index}`)?.cornerRadii?.join(" "),
	);

test("draws each group of settings as one segmented list", async () => {
	const application = await open("./window.tsx", DESKTOP);
	await application.host.send("page");
	await openAppearance(application);
	expect(corners(application)).toEqual(["16 16 4 4", "4 4 4 4", "4 4 16 16"]);

	await application.press("role:tab[Weather]");
	expect(corners(application)).toEqual(["16 16 4 4", "4 4 16 16"]);

	await application.type("label:Search settings", "language");
	await application.keyboard.press("enter");
	expect(corners(application)).toEqual(["16 16 16 16", "16 16 16 16"]);
});

for (const colorScheme of ["light", "dark"] as const)
	test(`marks the open page as the open session is marked in ${colorScheme}, also under the pointer`, async () => {
		const application = await open("./window.tsx", { ...DESKTOP, colorScheme });

		// The accent at 8 percent, as the session list has it.
		const mint = `${defaultThemes[colorScheme].colors.primary}14`;
		await application.press("label:Settings");

		const fill = () => application.viewStyle("role:tab[General]")?.backgroundColor;
		expect(fill()).toBe(mint);

		await application.hover("role:tab[General]");
		expect(fill()).toBe(mint);
		expect(application.viewStyle("role:tab[Appearance]")?.backgroundColor).not.toBe(mint);
	});

const MODES = ["System", "Light", "Dark"];

/** Opens the settings with the keyboard on the picked mode. */
async function openAtModes(application: App) {
	for (const key of ["mod+,", "down", "tab"]) await application.keyboard.press(key);
}

/** The look of the card of a mode: its edge and its fill, and the color of its name. */
function card(application: App, mode: string) {
	const style = application.viewStyle(`role:radio[${mode}]`);

	return {
		edge: style?.borderWidths?.[0],
		edgeColor: style?.borderColors?.[0],
		fill: style?.backgroundColor,
		name: application.spanStyle(`role:radio[${mode}] >> text:${mode}`).color,
	};
}

for (const { kind, colors } of [light, dark])
	test(`marks the picked mode by its edge and its name in the ${kind} theme, and moves nothing`, async () => {
		const application = await withPreferences("{}", kind);
		await openAtModes(application);

		const picked = {
			edge: 2,
			edgeColor: `${colors.primary}ff`,
			fill: `${colors.card}ff`,
			name: `${colors.foreground}ff`,
		};

		const other = {
			edge: 1,
			edgeColor: `${colors.border}ff`,
			fill: `${colors.card}ff`,
			name: `${colors["muted-foreground"]}ff`,
		};
		const looks = () => MODES.map((mode) => card(application, mode));
		const places = () =>
			MODES.flatMap((mode) =>
				["", " >> id:windowPicture >> nth=0", ` >> text:${mode}`].map((part) =>
					application.layout(`role:radio[${mode}]${part}`),
				),
			);

		expect(looks()).toEqual([picked, other, other]);
		const before = places();

		// The mode of the appearance that already shows, so that the colors stay.
		await application.keyboard.press(kind === "light" ? "right" : "left");
		expect(looks()).toEqual(kind === "light" ? [other, picked, other] : [other, other, picked]);
		expect(places()).toEqual(before);

		// Without its color the edge still stands out from the card and from the edges beside it.
		for (const color of [colors.card, colors.border]) expect(contrast(colors.primary, color)).toBeGreaterThan(3);
	});

for (const { kind, colors } of [light, dark])
	test(`answers the pointer with a fill in the ${kind} theme, and keeps the edge for the picked mode`, async () => {
		const application = await withPreferences("{}", kind);
		await openAppearance(application);

		for (const mode of MODES) {
			const before = card(application, mode);
			await application.hover(`text:${mode}`);
			const { fill, ...rest } = card(application, mode);

			expect({ ...rest, fill: before.fill }).toEqual(before);

			// The fill lies over that of the setting, which lies over the panel.
			const setting = over(
				application.viewStyle("id:setting >> nth=0")?.backgroundColor ?? undefined,
				colors.background,
			);

			const hovered = over(fill ?? undefined, setting);
			expect(contrast(hovered, setting)).toBeGreaterThan(1.1);
			expect(contrast(colors["muted-foreground"], hovered)).toBeGreaterThan(4.5);
		}
	});

test("is one stop of the keyboard, where the arrows change the mode", async () => {
	const application = await open("./window.tsx", DESKTOP);
	await application.host.send("theme", night);
	await openAtModes(application);

	for (const mode of ["light", "dark", "system"]) {
		await application.keyboard.press("right");
		expect(saved(application).mode).toBe(mode);
	}

	// The light theme comes between the modes and the dark one.
	await application.keyboard.press("tab");
	await application.keyboard.press("tab");
	await application.keyboard.press("space");
	expect(application.shows("text:Night")).toBe(true);
});

test("draws each mode in the themes that the person picked", async () => {
	const application = await open("./window.tsx", DESKTOP);
	await application.host.send("theme", night);
	await openAppearance(application);

	const pictures = () =>
		MODES.map((mode) =>
			Array.from(
				{ length: application.count(`role:radio[${mode}] >> id:windowPicture`) },
				(_, index) => application.viewStyle(`role:radio[${mode}] >> id:windowPicture >> nth=${index}`)?.backgroundColor,
			),
		);

	const [day, dusk, midnight] = [light, dark, night.theme].map(({ colors }) => `${colors.background}ff`);
	expect(pictures()).toEqual([[day, dusk], [day], [dusk]]);

	await application.press("label:Dark theme");
	await application.press("text:Night");
	expect(pictures()).toEqual([[day, midnight], [day], [midnight]]);

	await application.host.send("remove");
	expect(pictures()).toEqual([[day, dusk], [day], [dusk]]);
});

for (const [width, height] of [
	[1200, 780],
	[720, 480],
])
	test(`shares the width of the setting among the modes at ${width} points, under its texts`, async () => {
		const application = await open("./window.tsx", { ...DESKTOP, width, height });
		await openAppearance(application);

		const title = place(application, "text:Mode");
		const description = place(application, "text:With System, Jade turns light or dark with your device.");
		const page = place(application, "role:tabpanel[Appearance]");
		const cards = MODES.map((mode) => place(application, `role:radio[${mode}]`));
		const [first, , last] = cards;

		// The space at the right of the last card is the one at the left of the first.
		expect(first.x).toBe(title.x);
		expect(Math.abs(page.x + page.width - last.x - last.width - (first.x - page.x))).toBeLessThan(1);
		expect(first.y).toBeGreaterThan(description.y + description.height);

		for (const { y, width: cardWidth } of cards) {
			expect(y).toBe(first.y);
			expect(Math.abs(cardWidth - first.width)).toBeLessThanOrEqual(1);
		}
	});

for (const [locale, search, language, login, page, controlsOfPage] of [
	[
		"en-US",
		"Search settings",
		"Application language",
		"Open Jade at login",
		"Appearance",
		["label:Mode", "text:Jade Light", "text:Jade Dark"],
	],
	[
		"pt-BR",
		"Buscar configurações",
		"Idioma do aplicativo",
		"Abrir o Jade ao iniciar a sessão do Mac",
		"Aparência",
		["label:Modo", "text:Jade Light", "text:Jade Dark"],
	],
] as const)
	test(`fits its smallest window in ${locale}`, async () => {
		const application = await open("./window.tsx", { ...DESKTOP, width: 720, height: 480, locale });

		await application.keyboard.press("mod+,");

		for (const name of [search, language, login])
			expect(application.layout(`label:${name}`)).toMatchObject({ clipped: false });

		await application.press(`role:tab[${page}]`);

		for (const control of controlsOfPage) {
			// The page is longer than the window, so the last control is a scroll away.
			if (control === controlsOfPage.at(-1)) await application.scroll(control, 200);

			expect(application.layout(control)).toMatchObject({ clipped: false });
		}
	});

for (const [width, height] of [
	[720, 480],
	[1200, 780],
	[1920, 1200],
] as const)
	test(`keeps every control near its title in the window that opens over one of ${width} by ${height}`, async () => {
		const application = await open("./window.tsx", { ...DESKTOP, width, height });
		await openAppearance(application);

		// The pictures of the modes take the whole row, which has 16 points before and after them.
		const page = place(application, "role:tabpanel[Appearance]");
		const modes = place(application, "label:Mode");
		const row = { start: modes.x - 16, end: modes.x + modes.width + 16 };
		expect(row.end - row.start).toBeLessThanOrEqual(720);
		expect(row.start - page.x).toBe(page.x + page.width - row.end);
	});

test("narrows the column of the pages before the page, in a window that gets smaller", async () => {
	const application = await open("./window.tsx", DESKTOP);
	await openAppearance(application);

	// Beside the column are the page, with its edge, and 8 points after it.
	for (const [windowWidth, column] of [
		[1200, 300],
		[676, 300],
		[626, 250],
		[576, 200],
	]) {
		await application.setViewport(windowWidth, 480);
		const page = place(application, "role:tabpanel[Appearance]");
		expect([page.x, page.width]).toEqual([column, windowWidth - column - 8]);
	}
});

for (const kind of ["light", "dark"] as const)
	test(`draws both windows in the ${kind} theme, and changes both at once`, async () => {
		const application = await withPreferences("{}", kind);
		const other = kind === "light" ? "dark" : "light";
		await openAppearance(application);

		const looks = () => [application.viewStyle("id:settings")?.backgroundColor, look(application)];
		const looksOf = ({ colors }: Theme) => [`${colors.sidebar}ff`, `${colors.tertiary}ff`];
		expect(looks()).toEqual(looksOf(defaultThemes[kind]));

		await application.press(`role:radio[${other === "dark" ? "Dark" : "Light"}]`);
		expect(looks()).toEqual(looksOf(defaultThemes[other]));
	});

for (const platform of ["ios", "android"] as const) {
	// Without a simulator NSH draws the two columns of iOS over each other, and no press reaches the list. A keyboard does.
	const openSettings = (application: App, label: string) =>
		platform === "ios" ? application.keyboard.press("mod+,") : application.press(`label:${label}`);

	const openPhone = async () => {
		const application = await open("./window.tsx", { platform, width: 390, height: 844 });
		await openSettings(application, "Settings");

		return application;
	};

	// Without a window NSH tells the title of a page only on iOS, where the bar of the system shows it.
	const titled = (title: string) => (platform === "ios" ? [`header ${title}`] : []);

	// The button of iOS is one of the system, which NSH has only in a simulator.
	const closing = (label: string) => (platform === "ios" ? [] : [`button ${label}`]);

	test(`shows one column on ${platform}, with a way back from a page to the list and from the list to the application`, async () => {
		const application = await openPhone();
		const list = [
			...titled("Settings"),
			...closing("Close the settings"),
			"button General",
			"button Appearance",
			"button Projects",
			"button Plugins",
			"button Host",
		];

		expect(controls(application)).toEqual(list);

		await application.press("text:Appearance");
		expect(controls(application)).toEqual([
			...titled("Appearance"),
			...closing("Close the settings"),
			"header Colors",
			"radiogroup Mode",
			"radio System on",
			"radio Light",
			"radio Dark",
			"button Light theme, Jade Light",
			"button Dark theme, Jade Dark",
		]);

		await application.press("text:Dark");
		expect(look(application)).toBe(`${dark.colors.tertiary}ff`);

		// Many options have a page of their own, which stays as the person tries them.
		await application.press("text:Dark theme");
		expect(controls(application)).toEqual([
			...titled("Dark theme"),
			...closing("Close the settings"),
			"radiogroup Dark theme",
			...bundledThemes.dark.map(({ theme }, index) => `radio ${theme.name}${index === 0 ? " on" : ""}`),
		]);

		await application.press("text:Dracula");
		await application.back();
		expect(controls(application)).toContain("button Dark theme, Dracula");

		await application.back();
		expect(controls(application)).toEqual(list);

		await application.back();
		await application.waitUntil(() => controls(application).length === 0);
	});

	test(`closes from a page on ${platform}, and opens at the list again`, async () => {
		const application = await openPhone();

		await application.press("text:General");

		// Back from the page, and then from the list, where no test reaches the button.
		const close =
			platform === "ios"
				? () => application.back().then(() => application.back())
				: () => application.press("label:Close the settings");

		await close();
		await application.waitUntil(() => controls(application).length === 0);

		await openSettings(application, "Settings");
		expect(controls(application)).toEqual([
			...titled("Settings"),
			...closing("Close the settings"),
			"button General",
			"button Appearance",
			"button Projects",
			"button Plugins",
			"button Host",
		]);
	});
}

test("leaves an open page before the settings when the dialog of Android takes the way back", async () => {
	const application = await open("./window.tsx", { platform: "android", width: 390, height: 844 });
	await application.press("label:Settings");
	await application.press("text:General");

	// Escape reaches the dialog the way the back button of Android does.
	await application.keyboard.press("escape");
	expect(controls(application)).toEqual([
		"button Close the settings",
		"button General",
		"button Appearance",
		"button Projects",
		"button Plugins",
		"button Host",
	]);

	await application.keyboard.press("escape");
	await application.waitUntil(() => controls(application).length === 0);
});

test("has the limit of the sessions that agents start on the page of the host, and gives it to the host", async () => {
	const application = await open("./window.tsx", DESKTOP);
	const limit = "label:Sessions at the same time";

	await application.press("label:Settings");
	await application.press("role:tab[Host]");
	expect(application.value(limit)).toBe("8");

	await application.clear(limit);
	await application.type(limit, "12");
	await application.keyboard.press("enter");
	await application.press("role:tab[Plugins]");
	await application.press("role:tab[Host]");
	expect(application.value(limit)).toBe("12");
});
