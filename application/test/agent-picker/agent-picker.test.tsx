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

async function openPanel(entry = "./few.tsx"): Promise<App> {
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
	const application = await open("./few.tsx", WINDOW);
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

test("never takes the mode without questions by a drag over the slider of the modes", async () => {
	const application = await openPanel();
	await application.host.send("trial", { modes: "slider" });
	await application.press("id:modes");
	await application.wait(100);
	await application.drag(`${SLIDER} >> nth=1`, { x: 400, y: 0 });
	expect(picked(application)).toBe("Opus 5.5, High, Plan");
});
