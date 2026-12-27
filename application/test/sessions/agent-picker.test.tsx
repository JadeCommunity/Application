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

/** The models that the list has, each with its level. */
function models(application: App): string[] {
	return readable(application.accessibility()).flatMap(({ role, name }) => (role === "option" ? [name] : []));
}

/** The headings of the list, each with the number of its models. */
function headings(application: App): string[] {
	return readable(application.accessibility()).flatMap(({ role, name }) =>
		role !== "option" && /, \d+(,|$)/.test(name) ? [name] : [],
	);
}

async function openPanel(entry = "./few-models.tsx", size: { width: number; height: number } = WINDOW): Promise<App> {
	const application = await open(entry, { ...WINDOW, ...size });
	await application.keyboard.press("mod+n");
	await application.press(PICKER);
	await application.waitFor("label:Search models");
	await application.wait(100);

	return application;
}

async function press(application: App, ...keys: string[]) {
	for (const key of keys) await application.keyboard.press(key);
}

test("takes a model with a level in one press on its bar", async () => {
	const application = await openPanel();
	expect(picked(application)).toBe("Opus 5.5, High, Ask");

	await application.press("id:model-claude-code/sonnet-5.5 >> id:bar-1");
	expect(picked(application)).toBe("Sonnet 5.5, Medium, Ask");

	// Each model comes back with the level that it had last.
	await application.press("text:Opus 5.5");
	expect(picked(application)).toBe("Opus 5.5, High, Ask");

	await application.press("id:model-claude-code/sonnet-5.5");
	expect(picked(application)).toBe("Sonnet 5.5, Medium, Ask");
});

test("opens with the models of the agent that is taken, and keeps what the person folds while it is open", async () => {
	const application = await openPanel();

	expect(headings(application)).toEqual(["Favorites, 2", "Claude Code, 3", "Pi, 2", "Codex, 1, Needs you to sign in"]);
	expect(models(application)).toEqual(["Opus 5.5, High", "Sonnet 5.5, High", "Haiku 5.5"]);

	await application.press("id:group-pi");
	await application.press("id:group-claude-code");
	expect(models(application)).toEqual(["GPT-5.5, Medium", "Gemini 3.5 Pro, Low"]);

	// A search folds nothing, and what was folded is so again after it.
	await press(application, "5", ".", "5");
	expect(headings(application)).toEqual(["Claude Code, 3", "Pi, 1", "Codex, 1, Needs you to sign in"]);
	expect(models(application)).toHaveLength(5);

	await press(application, "escape");
	expect(models(application)).toEqual(["GPT-5.5, Medium", "Gemini 3.5 Pro, Low"]);

	await press(application, "escape");
	expect(application.count(SLIDER)).toBe(0);
});

test("goes through the headings and the models with the arrows, and folds a heading with Left and Right", async () => {
	const application = await openPanel();

	// From the model that runs, past the two others to the heading of Pi, which opens, and to its second model.
	await press(application, "down", "down", "down", "right", "down", "down", "right", "enter");
	expect(picked(application)).toBe("Gemini 3.5 Pro, High");

	await press(application, "up", "up", "left");
	expect(models(application)).toEqual(["Opus 5.5, High", "Sonnet 5.5, High", "Haiku 5.5"]);

	// Return folds and opens too.
	await press(application, "enter");
	expect(models(application)).toHaveLength(5);
});

test("finds a model by its letters and takes it with a level, with the keyboard alone", async () => {
	const application = await openPanel();

	await press(application, "down", "right", "enter");
	expect(picked(application)).toBe("Sonnet 5.5, Extra high, Ask");

	await press(application, "g", "e", "m", "right", "enter");
	expect(picked(application)).toBe("Gemini 3.5 Pro, High");
});

test("moves the slider with the keys and with a drag, and says the level by its name", async () => {
	const application = await openPanel();
	const value = () =>
		JSON.stringify(readable(application.accessibility()).find(({ name }) => name === "Effort")?.value);
	expect(value()).toContain("High");

	await application.drag(SLIDER, { x: -200, y: 0 });
	expect(picked(application)).toBe("Opus 5.5, Low, Ask");

	await press(application, "tab", "end");
	expect(picked(application)).toBe("Opus 5.5, Max, Ask");
	expect(value()).toContain("Max");
});

test("changes the model and the level of a session that runs, and offers no other agent", async () => {
	const application = await open("./few-models.tsx", WINDOW);
	await application.press("text:Update the threat model");
	await application.press(PICKER);
	await application.waitFor("label:Search models");
	expect(headings(application)).toEqual(["Favorites, 1", "Claude Code, 3"]);

	await application.press("id:model-claude-code/sonnet-5.5 >> id:bar-4");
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

test("says in words that an agent has no levels of effort or no permission modes", async () => {
	const application = await openPanel();

	await application.press("text:Haiku 5.5");
	expect(application.shows("This model has no levels of effort.")).toBe(true);

	await application.press("id:group-pi");
	await application.press("text:Gemini 3.5 Pro");
	expect([picked(application), application.shows("Pi has no permission modes.")]).toEqual([
		"Gemini 3.5 Pro, Low",
		true,
	]);
});

test("keeps the favorites with a star, which moves no line while the panel is open", async () => {
	const application = await openPanel();

	await application.press("id:group-/favorites");
	expect(models(application).slice(0, 2)).toEqual(["Opus 5.5, High", "Gemini 3.5 Pro, Low"]);

	// A press on the star picks nothing.
	for (const star of [0, 0]) await application.press(`id:star >> nth=${star}`);
	expect([headings(application)[0], picked(application)]).toEqual(["Favorites, 0", "Opus 5.5, High, Ask"]);
	expect(application.shows("Press the star of a model to find it here.")).toBe(true);

	const reopen = async () => {
		const next = await open("./controls.tsx", { ...WINDOW, storage: application.storage() });
		await next.keyboard.press("mod+n");
		await next.press(PICKER);
		await next.waitFor("label:Search models");

		return next;
	};

	// Without one they have no heading, and the first one gets it as the panel opens the next time.
	const next = await reopen();
	expect(headings(next)[0]).toBe("Claude Code, 3");
	await next.keyboard.press("mod+d");
	expect(headings(next)[0]).toBe("Claude Code, 3");

	await press(next, "escape");
	await next.press(PICKER);
	await next.waitFor("label:Search models");
	expect(headings(next)[0]).toBe("Favorites, 1");
});

test("has no heading for one agent alone without a favorite", async () => {
	const application = await open("./controls.tsx", WINDOW);
	await application.press("text:Update the threat model");
	await application.press(PICKER);
	await application.waitFor("label:Search models");

	expect([headings(application), models(application)]).toEqual([
		[],
		["Opus 5.5, High", "Sonnet 5.5, High", "Haiku 5.5"],
	]);
});

test("searches the models of every agent, in any order of the words", async () => {
	const application = await openPanel("./many-models.tsx");

	await press(application, "v", "e", "r", "t", "e", "x", "space", "q", "w", "e", "n");
	expect(models(application)).toEqual(["Qwen 4 Coder on Google Vertex AI, Medium"]);

	await press(application, "z");
	expect(application.shows("No model matches “vertex qwenz”.")).toBe(true);
});

for (const [width, height] of [
	[1200, 780],
	[720, 480],
])
	test(`shows the headings of two agents as it opens in a window of ${width} by ${height}`, async () => {
		const application = await openPanel("./two-agents.tsx", { width, height });
		await application.setViewport(width, height);
		await press(application, "escape");

		for (const isStarted of [false, true]) {
			if (isStarted) await application.press("text:Update the threat model");

			await application.press(PICKER);
			await application.waitFor("label:Search models");
			await application.wait(100);

			const last = application.layout(isStarted ? "id:group-claude-code" : "id:group-pi");
			const slider = application.layout(SLIDER);

			expect(last).toMatchObject({ clipped: false });
			expect((last?.y ?? height) + (last?.height ?? 0)).toBeLessThanOrEqual(slider?.y ?? 0);
			expect(application.layout("id:modes")?.y).toBeLessThan(height - 30);

			await press(application, "escape");
		}
	});

test("keeps the heading of an agent at the top while its models scroll", async () => {
	const application = await openPanel("./many-models.tsx");
	await application.press("id:group-pi");
	await application.wait(100);

	const top = application.layout("id:group-pi")?.y ?? 0;
	await press(application, ...Array.from({ length: 14 }, () => "down"));
	await application.wait(100);

	// It can rest at a part of a point.
	expect(Math.abs((application.layout("id:group-pi")?.y ?? 0) - top)).toBeLessThanOrEqual(1);
	expect(application.layout("id:model-pi/gpt-5.5-on-openai")?.y).toBeLessThan(top);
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
