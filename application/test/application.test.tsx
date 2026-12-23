import type { AccessibilityNode, App, LayoutTreeNode } from "nsh/test";

import { searchIcon } from "@jade/icons";
import { expect, open, test } from "nsh/test";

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

/** Holds the sidebar's edge, and gives the function that moves it to `left`, in points of the window. */
async function holdEdge(application: App): Promise<(left: number) => Promise<void>> {
	const start = sidebar(application).frame.width;

	// The finger lands on the middle of the handle, a band of 9 points on the edge.
	await application.touch([{ id: 1, actions: [{ type: "down", target: "label:Resize the sidebar" }] }]);

	return (left) =>
		application.touch([{ id: 1, actions: [{ type: "move", position: { x: left - start + 4.5, y: 300 } }] }]);
}

function releaseEdge(application: App): Promise<void> {
	return application.touch([{ id: 1, actions: [{ type: "up" }] }]);
}

for (const colorScheme of ["light", "dark"] as const) {
	test(`shows a session, answers it and hides the sidebar in ${colorScheme}`, async () => {
		const application = await open("../src/index.tsx", {
			platform: "macos",
			width: 1200,
			height: 780,
			colorScheme,
		});

		expect(application.shows("Waiting for you")).toBe(true);
		expect(application.layout("text:Waiting for you")).toMatchObject({ clipped: false });
		expect(application.layout("label:Settings")).toMatchObject({ y: 744 });

		await application.press("Run plugins in JavaScript");
		expect(application.shows("Start with the runner.")).toBe(true);

		const selected = readable(application.accessibility()).filter((view) => view.selected);
		expect(selected).toHaveLength(1);
		expect(selected[0].name).toMatch("Run plugins in JavaScript");

		await expect(application.press("Send")).rejects.toMatchObject({ code: "ERR_NSH_TEST_DISABLED" });
		await application.type("Prompt", "Go on");
		await application.press("Send");
		expect(application.shows("Go on")).toBe(true);

		await application.type("Search sessions", "threat");
		expect(application.shows("Replay the recordings of Pi")).toBe(false);

		expect(names(application.accessibility())).not.toContain("Show the sidebar");
		await application.press("Hide the sidebar");
		expect(application.shows("Waiting for you")).toBe(false);
		expect(names(application.accessibility())).toContain("Show the sidebar");
		expect(names(application.accessibility())).not.toContain("Search sessions");
		await expect(application.press("New session")).rejects.toMatchObject({ code: "ERR_NSH_TEST_NOT_FOUND" });
		await expect(application.type("Search sessions", "plugins")).rejects.toMatchObject({
			code: "ERR_NSH_TEST_NOT_FOUND",
		});

		await application.press("Show the sidebar");
		expect(application.shows("Update the threat model")).toBe(true);
		expect(application.layout("text:Update the threat model")).toMatchObject({ clipped: false });
		expect(names(application.accessibility())).toContain("Search sessions");
		expect(names(application.accessibility())).not.toContain("Show the sidebar");
	});
}

test("keeps what was written in a session while another is open, and takes the focus away from it", async () => {
	const application = await open("../src/index.tsx", { platform: "macos", width: 1200, height: 780 });

	await application.type("Prompt", "Half a sentence");
	await application.press("Run plugins in JavaScript");

	for (const key of ["o", "k", "enter"]) await application.keyboard.press(key);

	expect([application.value("Prompt"), application.count("text:ok")]).toEqual(["", 0]);

	await application.press("text:Draw the shell on NSH");
	expect(application.value("Prompt")).toBe("Half a sentence");
});

test("starts with the first session open, and keeps each session's messages as others open", async () => {
	const application = await open("../src/index.tsx", { platform: "macos", width: 1200, height: 780 });
	const selected = () => readable(application.accessibility()).flatMap((view) => (view.selected ? [view.name] : []));

	expect(selected()).toHaveLength(1);
	expect(selected()[0]).toMatch("Draw the shell on NSH");
	expect(application.shows("The window has two parts:")).toBe(true);

	await application.press("Run plugins in JavaScript");
	await application.type("Prompt", "Go on");
	await application.press("Send");
	expect(application.shows("Go on")).toBe(true);

	await application.press("Draw the shell on NSH");
	expect([application.shows("The window has two parts:"), application.shows("Go on")]).toEqual([true, false]);

	await application.press("Run plugins in JavaScript");
	expect(application.shows("Go on")).toBe(true);
});

for (const { locale, ...texts } of [
	{
		locale: "en-US",
		empty: "No session is open.",
		noSessions: "There are no sessions yet.",
		search: "Search sessions",
		notFound: "No session has that name.",
		hide: "Hide the sidebar",
		show: "Show the sidebar",
		newSession: "New session",
	},
	{
		locale: "pt-BR",
		empty: "Nenhuma sessão está aberta.",
		noSessions: "Ainda não há sessões.",
		search: "Buscar sessões",
		notFound: "Nenhuma sessão tem esse nome.",
		hide: "Ocultar a barra lateral",
		show: "Mostrar a barra lateral",
		newSession: "Nova sessão",
	},
])
	test(`says that there are no sessions and none is open, and keeps the sidebar working, in ${locale}`, async () => {
		const application = await open("./without-sessions.tsx", { platform: "macos", width: 1200, height: 780, locale });

		expect(application.layout(`text:${texts.empty}`)).toMatchObject({ clipped: false });
		expect(application.layout(`text:${texts.noSessions}`)).toMatchObject({ clipped: false });

		await application.type(texts.search, "threat");
		expect([application.shows(texts.noSessions), application.shows(texts.notFound)]).toEqual([false, true]);
		await application.clear(texts.search);

		expect(names(application.accessibility())).not.toContain("Prompt");

		await application.press(texts.hide);
		await application.waitUntil(() => sidebar(application).hidden);
		expect(names(application.accessibility())).not.toContain(texts.newSession);
		expect(application.shows(texts.empty)).toBe(true);

		await application.press(texts.show);
		expect(names(application.accessibility())).toContain(texts.newSession);
	});

test("draws the search field as high as the button beside it, on the same line", async () => {
	const application = await open("../src/index.tsx", { platform: "macos", width: 1200, height: 780 });
	const fields = (nodes: LayoutTreeNode[]): LayoutTreeNode[] =>
		nodes.flatMap((node) => (node.children.some((child) => child.type === "input") ? [node] : fields(node.children)));
	const [search] = fields(application.layoutTree());

	expect(application.layout("label:New session")).toMatchObject({ y: search.frame.y, height: 28 });
	expect(search.frame.height).toBe(28);
});

for (const colorScheme of ["light", "dark"] as const)
	test(`shows the pointer over a field and the focus of its input, and moves nothing, in ${colorScheme}`, async () => {
		const application = await open("../src/index.tsx", { platform: "macos", width: 1200, height: 780, colorScheme });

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
			expect(frames()).toEqual(restFrames);

			await application.hover("text:/");
			expect(style()).toEqual(focused);

			await application.keyboard.press("tab");
			expect(style()).toEqual(rest);
		}
	});

test("types in a field after a press on its icon or its empty part, and sends a message once", async () => {
	const application = await open("../src/index.tsx", { platform: "macos", width: 1200, height: 780 });

	await application.press(`text:${searchIcon}`);
	for (const key of "threat") await application.keyboard.press(key);
	expect(application.value("Search sessions")).toBe("threat");
	expect(application.shows("Replay the recordings of Pi")).toBe(false);

	await application.press("id:composer", { position: { x: 20, y: 60 } });
	for (const key of "hello") await application.keyboard.press(key);
	expect([application.value("Search sessions"), application.value("Prompt")]).toEqual(["threat", "hello"]);

	await application.press("Send");
	expect([application.count("text:hello"), application.value("Prompt")]).toEqual([1, ""]);
});

test("reaches each control with Tab once, and no field besides its input", async () => {
	const application = await open("../src/index.tsx", { platform: "macos", width: 1200, height: 780 });

	// From one input to the other: the button of a new session, the four sessions and the settings.
	await application.press("label:Search sessions");
	for (let stop = 0; stop < 7; stop += 1) await application.keyboard.press("tab");

	await application.keyboard.press("a");
	expect([application.value("Search sessions"), application.value("Prompt")]).toEqual(["", "a"]);
});

test("shows the label of an icon button while the pointer rests on it, and names it once", async () => {
	const application = await open("../src/index.tsx", { platform: "macos", width: 1200, height: 780 });

	for (const label of ["Hide the sidebar", "New session", "Settings", "Send"]) {
		await application.hover(`label:${label}`);
		await application.waitFor(`text:${label}`);
		expect(application.layout(`text:${label}`)).toMatchObject({ clipped: false });
		expect(names(application.accessibility()).filter((name) => name === label)).toHaveLength(1);

		await application.hover("label:Prompt");
		await application.waitUntil(() => application.count(`text:${label}`) === 0);
	}
});

test("restyles a view whose variant changes after it is drawn", async () => {
	const application = await open("../src/index.tsx", { platform: "macos", width: 1200, height: 780 });

	await application.press("Hide the sidebar");
	expect(application.viewStyle("label:Show the sidebar")).toMatchObject({ effectiveOpacity: 1 });
	expect(application.layout("label:Show the sidebar")).toMatchObject({ width: 28, clipped: false });
});

test("draws the closing sidebar until its motion ends, then hides it", async () => {
	const application = await open("../src/index.tsx", { platform: "macos", width: 1200, height: 780 });

	await application.press("Hide the sidebar");
	expect([sidebar(application).frame.width, sidebar(application).hidden]).toEqual([0, false]);

	await application.waitUntil(() => sidebar(application).hidden);
	await application.press("Show the sidebar");
	expect([sidebar(application).frame.width, sidebar(application).hidden]).toEqual([260, false]);
});

test("turns the sidebar back when it is shown again while it closes", async () => {
	const application = await open("../src/index.tsx", { platform: "macos", width: 1200, height: 780 });

	await application.press("Hide the sidebar");
	await application.press("Show the sidebar");
	await application.wait(1000);
	expect([sidebar(application).frame.width, sidebar(application).hidden]).toEqual([260, false]);
});

test("fades the sidebar where it is, then closes it, when the person asks for less motion", async () => {
	const application = await open("../src/index.tsx", {
		platform: "macos",
		width: 1200,
		height: 780,
		reducedMotion: true,
	});

	await application.press("Hide the sidebar");
	expect([sidebar(application).frame.width, application.viewStyle("id:sidebar")?.opacity]).toEqual([260, 0]);

	await application.waitUntil(() => sidebar(application).hidden);
	expect(sidebar(application).frame.width).toBe(0);
});

test("keeps the width the person drags the sidebar to, within its limits, as it closes and opens", async () => {
	const application = await open("../src/index.tsx", { platform: "macos", width: 1200, height: 780 });
	const widths = () => [sidebar(application).frame.width, application.layout("label:Search sessions")?.width];

	for (const [by, width] of [
		[200, 400],
		[-250, 220],
		[60, 280],
	]) {
		await application.drag("label:Resize the sidebar", { x: by });
		expect(widths()).toEqual([width, width - 94]);
	}

	await application.press("Hide the sidebar");
	expect(names(application.accessibility())).not.toContain("Resize the sidebar");

	await application.press("Show the sidebar");
	expect(widths()).toEqual([280, 186]);
});

test("returns the sidebar to its first width with a double click on its edge", async () => {
	const application = await open("../src/index.tsx", { platform: "macos", width: 1200, height: 780 });

	await application.drag("label:Resize the sidebar", { x: 60 });
	expect(sidebar(application).frame.width).toBe(320);

	await application.press("label:Resize the sidebar");
	await application.press("label:Resize the sidebar");
	expect(sidebar(application).frame.width).toBe(260);
});

for (const reducedMotion of [false, true]) {
	test(`closes the sidebar while its edge is dragged past half of its minimum, ${reducedMotion ? "with less" : "with"} motion`, async () => {
		const application = await open("../src/index.tsx", { platform: "macos", width: 1200, height: 780, reducedMotion });

		await application.dragAndHold("label:Resize the sidebar", { x: -140 });
		await application.wait(500);
		expect([sidebar(application).frame.width, sidebar(application).hidden]).toEqual([220, false]);

		await application.drop();
		await application.dragAndHold("label:Resize the sidebar", { x: -120 });
		await application.waitUntil(() => sidebar(application).hidden);

		await application.drop();
		expect(sidebar(application).frame.width).toBe(0);
		expect(names(application.accessibility())).not.toContain("Resize the sidebar");

		await application.press("Show the sidebar");
		expect([sidebar(application).frame.width, sidebar(application).hidden]).toEqual([220, false]);
	});
}

for (const reducedMotion of [false, true]) {
	test(`follows the pointer however often the sidebar closes and opens in one drag, ${reducedMotion ? "with less" : "with"} motion`, async () => {
		const application = await open("../src/index.tsx", { platform: "macos", width: 1200, height: 780, reducedMotion });
		const width = () => sidebar(application).frame.width;

		const moveEdge = await holdEdge(application);

		for (const [pointer, expected] of [
			[230, 230],
			[160, 220],
		]) {
			await moveEdge(pointer);
			expect(width()).toBe(expected);
		}

		for (const beyond of [300, 380]) {
			await moveEdge(60);
			await application.waitUntil(() => sidebar(application).hidden);
			expect(width()).toBeLessThan(2);

			for (const [pointer, expected] of [
				[130, 220],
				[200, 220],
				[beyond, beyond],
				[500, 400],
				[beyond, beyond],
			]) {
				await moveEdge(pointer);
				expect([width(), sidebar(application).hidden]).toEqual([expected, false]);
			}
		}

		await releaseEdge(application);
		expect(width()).toBe(380);

		await application.press("Hide the sidebar");
		await application.waitUntil(() => sidebar(application).hidden);
		await application.press("Show the sidebar");
		expect(width()).toBe(380);
	});
}

test("closes the sidebar with a second drag, after one that closed it and came back to where it started", async () => {
	const application = await open("../src/index.tsx", { platform: "macos", width: 1200, height: 780 });

	const moveEdge = await holdEdge(application);
	await moveEdge(60);
	await moveEdge(260);
	await releaseEdge(application);
	expect(sidebar(application).frame.width).toBe(260);

	const moveEdgeAgain = await holdEdge(application);
	await moveEdgeAgain(60);
	await releaseEdge(application);
	await application.waitUntil(() => sidebar(application).hidden);
	expect(sidebar(application).frame.width).toBe(0);
	expect(names(application.accessibility())).not.toContain("Resize the sidebar");
});

test("follows a drag that starts as soon as the button opens the sidebar again", async () => {
	const application = await open("../src/index.tsx", { platform: "macos", width: 1200, height: 780 });

	await application.drag("label:Resize the sidebar", { x: -200 });
	await application.press("Show the sidebar");
	const moveEdge = await holdEdge(application);

	for (const [pointer, expected] of [
		[300, 300],
		[60, 0],
		[340, 340],
	]) {
		await moveEdge(pointer);
		expect(Math.floor(sidebar(application).frame.width / 2) * 2).toBe(expected);
	}

	await releaseEdge(application);
	expect(sidebar(application).frame.width).toBe(340);
});

test("leaves the sidebar open when a drag that started away from its edge ends over it", async () => {
	const application = await open("../src/index.tsx", { platform: "macos", width: 1200, height: 780 });

	await application.drag("text:/", { x: -280 });
	expect([sidebar(application).frame.width, sidebar(application).hidden]).toEqual([260, false]);
});

test("leaves room for the conversation in the smallest window with the widest sidebar", async () => {
	const application = await open("../src/index.tsx", { platform: "macos", width: 720, height: 480 });

	await application.drag("label:Resize the sidebar", { x: 200 });
	expect(sidebar(application).frame.width).toBe(400);

	for (const selector of ["text:/", "text:The window has two parts:", "label:Prompt", "label:Settings"])
		expect(application.layout(selector)).toMatchObject({ clipped: false });

	await application.type("Prompt", "Go on");
	await application.press("Send");
	expect(application.shows("Go on")).toBe(true);
});

test("follows the language of the system while the window is open", async () => {
	const application = await open("../src/index.tsx", { platform: "macos", width: 1200, height: 780 });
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

	expect(labels()).toEqual(english);
	expect(application.shows("Settled")).toBe(true);

	await application.setLocaleSettings({ languages: ["pt-BR"] });
	expect(labels()).toEqual(portuguese);
	expect([application.shows("Concluídas"), application.shows("Settled")]).toEqual([true, false]);

	await application.setLocaleSettings({ languages: ["en-US"] });
	expect(labels()).toEqual(english);
});

test("speaks English when the application lacks the language of the system", async () => {
	const application = await open("../src/index.tsx", {
		platform: "macos",
		width: 1200,
		height: 780,
		locale: "fr-FR",
	});

	expect(application.shows("Waiting for you")).toBe(true);
	expect(names(application.accessibility())).toContain("Hide the sidebar");
});

for (const { locale, edge, groups, ages } of [
	{
		locale: "en-US",
		edge: "Resize the sidebar",
		groups: ["Waiting for you", "Working", "Settled"],
		ages: ["2h", "1d"],
	},
	{
		locale: "pt-BR",
		edge: "Redimensionar a barra lateral",
		groups: ["Aguardando você", "Em andamento", "Concluídas"],
		ages: ["2 h", "1 dia"],
	},
]) {
	test(`fits the narrowest sidebar in ${locale}`, async () => {
		const application = await open("../src/index.tsx", { platform: "macos", width: 1200, height: 780, locale });

		await application.drag(`label:${edge}`, { x: -40 });
		expect(sidebar(application).frame.width).toBe(220);

		// A label of a group is one line of 16 points, with 8 points under it.
		for (const group of groups)
			expect(application.layout(`text:${group}`)).toMatchObject({ height: 24, clipped: false });

		for (const age of ages) expect(application.layout(`text:${age}`)).toMatchObject({ height: 16, clipped: false });
	});
}
