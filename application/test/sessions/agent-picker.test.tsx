import type { AccessibilityNode, App } from "nsh/test";

import { expect, open, test } from "nsh/test";

const WINDOW = { platform: "macos", width: 1200, height: 780 } as const;
const PICKER = "id:agentPicker";
const SLIDER = "id:levelSlider";

function readable(node: AccessibilityNode | null): AccessibilityNode[] {
	return node === null ? [] : [node, ...node.children.flatMap(readable)];
}

/** What the button of the panel says to screen readers. */
function picked(application: App): string | undefined {
	return readable(application.accessibility())
		.find(({ role, name }) => role === "button" && name.startsWith("Model, effort and permission mode: "))
		?.name.replace("Model, effort and permission mode: ", "");
}

async function openPanel(entry = "./few-models.tsx"): Promise<App> {
	const application = await open(entry, WINDOW);
	await application.keyboard.press("mod+n");
	await application.press(PICKER);
	await application.wait(100);

	return application;
}

async function press(application: App, ...keys: string[]) {
	for (const key of keys) await application.keyboard.press(key);
}

test("takes a model with a level in one press on its bar", async () => {
	const application = await openPanel();
	expect(picked(application)).toBe("Opus 5.5, High, Ask");

	await application.hover("text:Sonnet 5.5");
	await application.hover("id:bar-1 >> nth=1");
	await application.press("id:bar-1 >> nth=1");
	expect(picked(application)).toBe("Sonnet 5.5, Medium, Ask");

	// Each model comes back with the level that it had last.
	await application.press("text:Opus 5.5");
	expect(picked(application)).toBe("Opus 5.5, High, Ask");

	await application.press("text:Sonnet 5.5");
	expect(picked(application)).toBe("Sonnet 5.5, Medium, Ask");
});

test("picks a model, its level and a favorite with the keyboard alone", async () => {
	const application = await openPanel();

	await press(application, "down", "right", "enter");
	expect(picked(application)).toBe("Sonnet 5.5, Extra high, Ask");

	await press(application, "mod+d", "g", "e", "m", "down", "left", "right", "enter");
	expect(picked(application)).toBe("Gemini 3.5 Pro, High");

	await press(application, "escape", "escape");
	expect(application.count(SLIDER)).toBe(0);
});

test("moves the slider with the keys and with a drag, and says the level by its name", async () => {
	const application = await openPanel();
	const value = () => readable(application.accessibility()).find(({ name }) => name === "Effort")?.value;
	expect(JSON.stringify(value())).toContain("High");

	await application.drag(SLIDER, { x: -200, y: 0 });
	expect(picked(application)).toBe("Opus 5.5, Low, Ask");

	await press(application, "tab", "tab", "end");
	expect(picked(application)).toBe("Opus 5.5, Max, Ask");
	expect(JSON.stringify(value())).toContain("Max");
});

test("changes the model and the level of a session that runs, and offers no other agent", async () => {
	const application = await open("./few-models.tsx", WINDOW);
	await application.press("text:Update the threat model");
	await application.press(PICKER);
	await application.wait(100);
	expect([application.count("id:agent-claude-code"), application.count("id:agent-pi")]).toEqual([1, 0]);

	await application.hover("text:Sonnet 5.5");
	await application.hover("id:bar-4 >> nth=0");
	await application.press("id:bar-4 >> nth=0");
	expect(picked(application)).toBe("Sonnet 5.5, Max, Ask");
});

test("marks a mode with the arrows and takes it only with Return", async () => {
	const application = await openPanel();
	await application.press("id:modes");
	await press(application, "down", "down", "down");
	expect(picked(application)).toBe("Opus 5.5, High, Ask");

	await press(application, "enter");
	expect(picked(application)).toBe("Opus 5.5, High, Plan");
});

test("says in words that an agent has no levels of effort, no permission modes or no favorite", async () => {
	const application = await openPanel();

	await application.press("text:Haiku 5.5");
	expect(application.shows("This model has no levels of effort.")).toBe(true);

	await application.press("label:Pi");
	await application.press("text:Gemini 3.5 Pro");
	expect([picked(application), application.shows("Pi has no permission modes.")]).toEqual([
		"Gemini 3.5 Pro, Low",
		true,
	]);
});

test("keeps the favorites with a star, and finds them in one place", async () => {
	const application = await openPanel();
	const models = () =>
		readable(application.accessibility()).flatMap(({ role, name }) => (role === "option" ? [name] : []));

	await application.press("label:Favorites");
	expect(models()).toEqual(["Opus 5.5", "Gemini 3.5 Pro"]);

	// The star of the line under the pointer takes the press, and picks nothing.
	await application.hover("text:Gemini 3.5 Pro");
	await application.hover("id:star >> nth=1");
	await application.press("id:star >> nth=1");
	expect([models(), picked(application)]).toEqual([["Opus 5.5"], "Opus 5.5, High, Ask"]);

	const next = await open("./controls.tsx", { ...WINDOW, storage: application.storage() });
	await next.keyboard.press("mod+n");
	await next.press(PICKER);
	await next.press("label:Favorites");
	expect(next.shows("Press the star of a model to find it here.")).toBe(true);
});

test("searches the models of every agent, in any order of the words", async () => {
	const application = await openPanel("./many-models.tsx");
	const models = () =>
		readable(application.accessibility()).flatMap(({ role, name }) => (role === "option" ? [name] : []));

	await press(application, "v", "e", "r", "t", "e", "x", "space", "q", "w", "e", "n");
	expect(models()).toEqual(["Qwen 4 Coder on Google Vertex AI"]);

	await press(application, "z");
	expect(application.shows("No model matches “vertex qwenz”.")).toBe(true);
});

test("says when the agent does not run with the effort that was picked with a model", async () => {
	const application = await open("./controls.tsx", WINDOW);
	await application.press("text:Update the threat model");
	await application.host.send("failing", {
		reason: "effortNotSet",
		session: "threat-model",
		model: "sonnet",
		effort: "max",
	});

	await application.press(PICKER);
	await application.press("text:Sonnet 5.5");
	expect(application.shows("text:/^The agent does not run with the effort that you picked/")).toBe(true);
});

test("says that a pick is on its way once the agent takes longer than a moment for it", async () => {
	const application = await open("./controls.tsx", WINDOW);
	await application.press("text:Update the threat model");
	await application.host.send("hold", true);
	await application.press(PICKER);
	await application.press("text:Sonnet 5.5");
	expect(picked(application)).toBe("Opus 5.5, High, Ask");

	await application.wait(500);
	expect(picked(application)).toBe("Sonnet 5.5, High, changing…, Ask");

	await application.host.send("hold", false);
	await application.waitUntil(() => picked(application) === "Sonnet 5.5, High, Ask");
	expect(application.shows("changing…")).toBe(false);
});
