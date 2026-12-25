import type { AccessibilityNode, App, LayoutTreeNode } from "nsh/test";

import { searchIcon } from "@jade/icons";
import { expect, open, test } from "nsh/test";

import { defaultThemes } from "../src/themes/theme";
import { contrast, hueDistance } from "./colors";

/** The views that screen readers find, in the order they read them. */
function readable(node: AccessibilityNode | null): AccessibilityNode[] {
	return node === null ? [] : [node, ...node.children.flatMap(readable)];
}

function names(node: AccessibilityNode | null): string[] {
	return readable(node).map((view) => view.label ?? view.name);
}

/** The region that holds the sidebar, whose width moves as it opens and closes. */
function sidebar(application: App): LayoutTreeNode {
	const find = (nodes: LayoutTreeNode[]): LayoutTreeNode[] =>
		nodes.flatMap((node) => (node.testID === "sidebar" ? [node] : find(node.children)));
	const [region] = find(application.layoutTree());

	return region;
}

for (const colorScheme of ["light", "dark"] as const) {
	test(`shows a session, answers it and hides the sidebar in ${colorScheme}`, async () => {
		const application = await open("../src/samples.tsx", {
			platform: "macos",
			width: 1200,
			height: 780,
			colorScheme,
		});

		expect(application.shows("Waiting for you")).toBe(true);
		expect(application.layout("text:Waiting for you")).toMatchObject({ clipped: false });
		expect(application.layout("label:Settings")).toMatchObject({ y: 744 });

		await application.press("Update the threat model");
		expect(application.shows("Name the new repositories in the threat model.")).toBe(true);

		const selected = readable(application.accessibility()).filter((view) => view.selected);
		expect(selected).toHaveLength(1);
		expect(selected[0].name).toMatch("Update the threat model");

		await expect(application.press("Send")).rejects.toMatchObject({ code: "ERR_NSH_TEST_DISABLED" });
		await application.type("Prompt", "Go on");
		await application.press("Send");
		expect(application.shows("Go on")).toBe(true);

		await application.type("Search sessions", "threat");
		expect(application.shows("Replay the recordings of Pi")).toBe(false);

		expect(names(application.accessibility())).not.toContain("Show the sidebar");
		await application.press("Hide the sidebar");
		await application.waitUntil(() => sidebar(application).hidden);
		expect(application.shows("Waiting for you")).toBe(false);
		expect(names(application.accessibility())).toContain("Show the sidebar");
		expect(names(application.accessibility())).not.toContain("Search sessions");
		await expect(application.press("New session")).rejects.toMatchObject({ code: "ERR_NSH_TEST_NOT_FOUND" });
		await expect(application.type("Search sessions", "plugins")).rejects.toMatchObject({
			code: "ERR_NSH_TEST_NOT_FOUND",
		});

		await application.press("Show the sidebar");
		expect(application.layout("text:Update the threat model >> nth=0")).toMatchObject({ clipped: false });
		expect(names(application.accessibility())).toContain("Search sessions");
		expect(names(application.accessibility())).not.toContain("Show the sidebar");
	});
}

test("keeps what was written in a session while another is open, and gives the next keys to that one", async () => {
	const application = await open("../src/samples.tsx", { platform: "macos", width: 1200, height: 780 });

	await application.type("Prompt", "Half a sentence");
	await application.press("Update the threat model");

	for (const key of ["o", "k", "enter"]) await application.keyboard.press(key);

	expect([application.value("Prompt"), application.count("text:ok")]).toEqual(["", 1]);

	await application.press("text:Draw the shell on NSH");
	expect(application.value("Prompt")).toBe("Half a sentence");
});

test("keeps the caret in the composer after a press on a button of the sidebar", async () => {
	const application = await open("../src/samples.tsx", { platform: "macos", width: 1200, height: 780 });

	await application.press("Prompt");

	for (const [index, button] of ["label:Hide the sidebar", "label:Show the sidebar"].entries()) {
		await application.press(button);
		await application.keyboard.press("a");
		expect(application.value("Prompt")).toBe("a".repeat(index + 1));
	}

	// Also when the sidebar that closes had it.
	await application.press("label:Search sessions");
	await application.press("label:Hide the sidebar");
	await application.keyboard.press("b");
	expect(application.value("Prompt")).toBe("aab");
});

test("gives the caret to the composer after a press on a button of a row, also when the search had it", async () => {
	const application = await open("../src/samples.tsx", { platform: "macos", width: 1200, height: 780 });

	await application.press("New session");
	await application.type("Prompt", "Half");
	await application.press("Update the threat model");

	for (const [index, [row, button]] of [
		["Update the threat model", "Settle the session"],
		["Half", "Delete the draft"],
		["Half", "Bring the draft back"],
	].entries()) {
		await application.press("label:Search sessions");
		await application.hover(`text:${row} >> nth=0`);
		await application.press(`label:${button}`);
		await application.keyboard.press("a");
		expect([button, application.value("Prompt")]).toEqual([button, "a".repeat(index + 1)]);
	}
});

test("starts with the first session open, and keeps each session's messages as others open", async () => {
	const application = await open("../src/samples.tsx", { platform: "macos", width: 1200, height: 780 });
	const selected = () => readable(application.accessibility()).flatMap((view) => (view.selected ? [view.name] : []));

	expect(selected()).toHaveLength(1);
	expect(selected()[0]).toMatch("Draw the shell on NSH");
	expect(application.shows("The window has two parts:")).toBe(true);

	await application.press("Update the threat model");
	await application.type("Prompt", "Go on");
	await application.press("Send");
	expect(application.shows("Go on")).toBe(true);

	await application.press("Draw the shell on NSH");
	expect([application.shows("The window has two parts:"), application.shows("Go on")]).toEqual([true, false]);

	await application.press("Update the threat model");
	expect(application.shows("Go on")).toBe(true);
});

for (const { locale, ...texts } of [
	{
		locale: "en-US",
		noProject: "No project",
		search: "Search sessions",
		notFound: "No session matches “threat”.",
		hide: "Hide the sidebar",
		show: "Show the sidebar",
		newSession: "New session",
	},
	{
		locale: "pt-BR",
		noProject: "Sem projeto",
		search: "Buscar sessões",
		notFound: "Nenhuma sessão corresponde a “threat”.",
		hide: "Ocultar a barra lateral",
		show: "Mostrar a barra lateral",
		newSession: "Nova sessão",
	},
])
	test(`starts with a new session without a project while there are no sessions, in ${locale}`, async () => {
		const application = await open("./without-sessions.tsx", { platform: "macos", width: 1200, height: 780, locale });

		// The next key is for its composer.
		await application.keyboard.press("k");
		expect(application.value("Prompt")).toBe("k");

		for (const text of [texts.noProject, texts.newSession])
			expect(application.layout(`text:${text} >> nth=0`)).toMatchObject({ clipped: false });

		await application.type(texts.search, "threat");
		expect(application.shows(texts.notFound)).toBe(true);
		await application.clear(texts.search);

		await application.press(texts.hide);
		await application.waitUntil(() => sidebar(application).hidden);
		await application.press(texts.show);
		expect(application.value("Prompt")).toBe("k");
	});

test("draws the search field as high as the button beside it, on the same line", async () => {
	const application = await open("../src/samples.tsx", { platform: "macos", width: 1200, height: 780 });
	const fields = (nodes: LayoutTreeNode[]): LayoutTreeNode[] =>
		nodes.flatMap((node) => (node.children.some((child) => child.type === "input") ? [node] : fields(node.children)));
	const [search] = fields(application.layoutTree());

	expect(application.layout("label:New session")).toMatchObject({ y: search.frame.y, height: 28 });
	expect(search.frame.height).toBe(28);
});

test("keeps the color of what is alive for that, and gives no project its hue", async () => {
	const application = await open("../src/samples.tsx", { platform: "macos", width: 1200, height: 780 });
	const count = application.count("id:projectMark");
	const colors = Array.from(
		{ length: count },
		(_, index) => application.viewStyle(`id:projectMark >> nth=${index}`)?.backgroundColor ?? "",
	);

	// The three sessions that show, and the open one again in the title of the panel.
	expect(colors).toHaveLength(4);
	for (const color of colors) expect(hueDistance(color, defaultThemes.light.colors.primary)).toBeGreaterThan(20);
});

for (const colorScheme of ["light", "dark"] as const)
	test(`shows the pointer over a field and the focus of its input, and moves nothing, in ${colorScheme}`, async () => {
		const application = await open("../src/samples.tsx", { platform: "macos", width: 1200, height: 780, colorScheme });

		for (const [field, input] of [
			["id:searchField", "label:Search sessions"],
			["id:composer", "label:Prompt"],
		]) {
			const style = () => application.viewStyle(field);
			const frames = () => [application.layout(field), application.layout(input)];
			const rest = style();
			const restFrames = frames();

			await application.hover(input);
			const hovered = style();
			expect(hovered?.borderColors).not.toEqual(rest?.borderColors);
			expect(frames()).toEqual(restFrames);

			// The pointer stays over the field, whose focus shows over it.
			await application.press(input);
			const focused = style();
			expect(focused?.borderColors).not.toEqual(rest?.borderColors);
			expect(focused?.borderColors).not.toEqual(hovered?.borderColors);
			expect(focused?.borderWidths).toEqual(rest?.borderWidths);

			const edge = focused?.borderColors?.[0] ?? "";
			const { background, card, muted, primary, sidebar } = defaultThemes[colorScheme].colors;
			expect(edge).toBe(`${primary}ff`);
			for (const surface of [background, card, muted, sidebar]) expect(contrast(edge, surface)).toBeGreaterThan(3);

			expect(frames()).toEqual(restFrames);

			await application.hover("text:/");
			expect(style()).toEqual(focused);

			await application.keyboard.press("tab");
			expect(style()).toEqual(rest);
		}
	});

test("types in a field after a press on its icon or its empty part, and sends a message once", async () => {
	const application = await open("../src/samples.tsx", { platform: "macos", width: 1200, height: 780 });
	await application.press("Update the threat model");

	await application.press(`text:${searchIcon}`);
	for (const key of "threat") await application.keyboard.press(key);
	expect(application.value("Search sessions")).toBe("threat");
	expect(application.shows("Replay the recordings of Pi")).toBe(false);

	await application.press("id:composer", { position: { x: 4, y: 40 } });
	for (const key of "hello") await application.keyboard.press(key);
	expect([application.value("Search sessions"), application.value("Prompt")]).toEqual(["threat", "hello"]);

	await application.press("Send");
	expect([application.count("text:hello"), application.value("Prompt")]).toEqual([1, ""]);
});

test("reaches each control with Tab once, and no field besides its input", async () => {
	const application = await open("../src/samples.tsx", { platform: "macos", width: 1200, height: 780 });

	// From one input to the other: the list of the sessions, the settings and the ring of the context.
	await application.press("Update the threat model");
	await application.press("label:Search sessions");
	for (let stop = 0; stop < 4; stop += 1) await application.keyboard.press("tab");

	await application.keyboard.press("a");
	expect([application.value("Search sessions"), application.value("Prompt")]).toEqual(["", "a"]);
});

test("shows the label of an icon button and the keys of its command while the pointer rests on it, and names it once", async () => {
	const application = await open("../src/samples.tsx", { platform: "macos", width: 1200, height: 780 });
	const keys = () => application.texts().filter((text) => text.includes("⌘"));
	await application.press("Update the threat model");

	for (const [label, shortcut] of [
		["Hide the sidebar", "⌘B"],
		["New session", "⌘N"],
		["Settings", "⌘,"],
		["Send", undefined],
	]) {
		await application.hover(`label:${label}`);
		await application.waitFor(`text:${label}`);
		expect(application.layout(`text:${label}`)).toMatchObject({ clipped: false });
		expect(keys()).toEqual(shortcut === undefined ? [] : [shortcut]);

		// Screen readers hear the label from the button alone, and the keys from nothing.
		const heard = names(application.accessibility());
		expect(heard.filter((name) => name === label)).toHaveLength(1);
		expect(heard.filter((name) => name.includes("⌘"))).toEqual([]);

		await application.hover("label:Prompt");
		await application.waitUntil(() => application.count(`text:${label}`) === 0);
	}
});

for (const colorScheme of ["light", "dark"] as const)
	test(`tells the keys in a tooltip from its label by their color, which can be read, in ${colorScheme}`, async () => {
		const application = await open("../src/samples.tsx", { platform: "macos", width: 1200, height: 780, colorScheme });
		const { foreground, tertiary, card } = defaultThemes[colorScheme].colors;

		await application.hover("label:New session");
		await application.waitFor("text:New session");

		const colors = ["text:New session", "text:⌘N"].map((selector) => application.spanStyle(selector).color);
		expect(colors).toEqual([`${foreground}ff`, `${tertiary}ff`]);
		expect(contrast(tertiary, card)).toBeGreaterThan(4.5);
	});

test("writes the keys of a tooltip as the system does", async () => {
	const application = await open("../src/samples.tsx", { platform: "windows", width: 1200, height: 780 });

	await application.hover("label:New session");
	await application.waitFor("text:Ctrl+N");
});

test("restyles a view whose variant changes after it is drawn", async () => {
	const application = await open("../src/samples.tsx", { platform: "macos", width: 1200, height: 780 });

	await application.press("Hide the sidebar");
	expect(application.viewStyle("label:Show the sidebar")).toMatchObject({ effectiveOpacity: 1 });
	expect(application.layout("label:Show the sidebar")).toMatchObject({ width: 28, clipped: false });
});

test("leaves room for the conversation in the smallest window with the widest sidebar", async () => {
	const application = await open("../src/samples.tsx", { platform: "macos", width: 720, height: 480 });

	await application.drag("label:Resize the sidebar", { x: 200 });
	expect(sidebar(application).frame.width).toBe(400);

	await application.openWithUrl("jade://session/threat-model");

	for (const selector of ["text:/", "text:/^Done. It names/", "label:Prompt", "label:Settings"])
		expect(application.layout(selector)).toMatchObject({ clipped: false });

	await application.type("Prompt", "Go on");
	await application.press("Send");
	expect(application.shows("Go on")).toBe(true);
});

test("opens the window where the person left it", async () => {
	const bounds = { origin: { x: 100, y: 80 }, size: { width: 900, height: 600 } };
	const application = await open("../src/samples.tsx", {
		platform: "macos",
		storage: { "nsh.window:main": JSON.stringify({ mode: "normal", bounds }) },
	});

	expect(application.window("main").state()?.bounds).toEqual(bounds);
});

test("follows the language of the system while the window is open", async () => {
	const application = await open("../src/samples.tsx", { platform: "macos", width: 1200, height: 780 });
	const english = ["Hide the sidebar", "Search sessions", "New session", "Settings", "Send", "Resize the sidebar"];
	const portuguese = [
		"Ocultar a barra lateral",
		"Buscar sessões",
		"Nova sessão",
		"Configurações",
		"Enviar",
		"Redimensionar a barra lateral",
	];

	const labels = () =>
		names(application.accessibility()).filter((name) => english.includes(name) || portuguese.includes(name));

	await application.press("Update the threat model");
	expect(labels()).toEqual(english);
	expect(application.shows("Settled")).toBe(true);

	await application.setLocaleSettings({ languages: ["pt-BR"] });
	expect(labels()).toEqual(portuguese);
	expect([application.shows("Encerradas"), application.shows("Settled")]).toEqual([true, false]);

	await application.setLocaleSettings({ languages: ["en-US"] });
	expect(labels()).toEqual(english);
});

test("speaks English when the application lacks the language of the system", async () => {
	const application = await open("../src/samples.tsx", {
		platform: "macos",
		width: 1200,
		height: 780,
		locale: "fr-FR",
	});

	expect(application.shows("Waiting for you")).toBe(true);
	expect(names(application.accessibility())).toContain("Hide the sidebar");
});

for (const { locale, edge, groups, settled, ages } of [
	{
		locale: "en-US",
		edge: "Resize the sidebar",
		groups: ["Waiting for you", "Active", "Working"],
		settled: "Settled",
		ages: ["1d"],
	},
	{
		locale: "pt-BR",
		edge: "Redimensionar a barra lateral",
		groups: ["Aguardando você", "Ativas", "Em andamento"],
		settled: "Encerradas",
		ages: ["1 dia"],
	},
]) {
	test(`fits the narrowest sidebar in ${locale}`, async () => {
		const application = await open("../src/samples.tsx", { platform: "macos", width: 1200, height: 780, locale });

		await application.drag(`label:${edge}`, { x: -80 });
		expect(sidebar(application).frame.width).toBe(220);

		// A label of a group is one line of 16 points, with 8 points under it.
		for (const group of groups)
			expect(application.layout(`text:${group}`)).toMatchObject({ height: 24, clipped: false });

		expect(application.layout(`text:${settled}`)).toMatchObject({ height: 16, clipped: false });

		for (const age of ages) expect(application.layout(`text:${age}`)).toMatchObject({ height: 16, clipped: false });
	});
}

test("answers the pointer on every kind of button, with the corners of the field beside them", async () => {
	const application = await open("../src/samples.tsx", { platform: "macos", width: 1200, height: 780 });

	await application.press("Update the threat model");
	await application.type("Prompt", "Go on");

	for (const button of ["label:New session", "label:Send"]) {
		const rest = application.viewStyle(button);
		expect(rest?.cornerRadii).toEqual(application.viewStyle("id:searchField")?.cornerRadii);

		await application.hover(button);
		expect(application.viewStyle(button)?.backgroundColor).not.toBe(rest?.backgroundColor);
	}
});
