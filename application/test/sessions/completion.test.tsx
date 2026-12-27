import type { AccessibilityNode, App, OpenOptions } from "nsh/test";

import { describe, expect, open, test } from "nsh/test";

const WINDOW = { platform: "macos", width: 1200, height: 780, clock: {} } as const;
const PHONE = { platform: "android", width: 393, height: 852, safeArea: { top: 59, bottom: 34 } } as const;
const PROMPT = "label:Prompt";
const LIST = "id:suggestions";

/** The application with the session that works in the project Host, and changed a file there. */
async function openSession(options?: OpenOptions): Promise<App> {
	const application = await open("./drafts.tsx", { ...WINDOW, ...options });

	await application.press("text:Run plugins in JavaScript >> nth=0");

	return application;
}

async function type(application: App, text: string) {
	await application.type(PROMPT, text);
	await application.wait(20);
}

async function press(application: App, ...keys: string[]) {
	for (const key of keys) await application.keyboard.press(key);
}

function readable(node: AccessibilityNode | null): AccessibilityNode[] {
	return node === null ? [] : [node, ...node.children.flatMap(readable)];
}

/** The rows of the list as screen readers read them. The marked one starts with "> ". */
function rows(application: App): string[] {
	return readable(application.accessibility()).flatMap(({ role, name, selected }) =>
		role === "option" ? [selected ? `> ${name}` : name] : [],
	);
}

test("finds files by parts of their names, with what the session changed first", async () => {
	const said: string[] = [];
	const application = await openSession({ modules: { nsh: { announce: (text: string) => void said.push(text) } } });

	await type(application, "Look at @");
	expect(rows(application).slice(0, 2)).toEqual(["> lib.rs, in crates/jade-runner/src, changed", "Cargo.toml"]);

	await type(application, "runner engine");
	expect(rows(application)).toEqual([
		"> engine.rs, in crates/jade-runner/src",
		"engine test.rs, in crates/jade-runner/tests/runner",
	]);

	expect(said.at(-1)).toBe("engine.rs, in crates/jade-runner/src. The first of 2");
});

test("goes through the list with the arrows, and takes a file with Return, Tab or a press", async () => {
	const application = await openSession();

	await type(application, "@engine");
	await press(application, "down");
	expect(rows(application).at(1)).toBe("> engine test.rs, in crates/jade-runner/tests/runner");
	await press(application, "down", "up", "enter");
	expect(application.value(PROMPT)).toBe("@engine test.rs ");
	expect(application.count(LIST)).toBe(0);

	await type(application, "@lib");
	await press(application, "tab");
	await type(application, "@host.wit");
	await application.press("text:host.wit");
	expect(application.value(PROMPT)).toBe("@engine test.rs @lib.rs @host.wit ");
});

test("closes with Escape and leaves the text, until another word begins", async () => {
	const application = await openSession();

	await type(application, "@lib");
	await press(application, "escape");
	expect([application.value(PROMPT), application.count(LIST)]).toEqual(["@lib", 0]);

	await type(application, ".rs");
	expect(application.count(LIST)).toBe(0);

	await type(application, " @lib");
	expect(application.count(LIST)).toBe(1);
});

test("stays away while nothing is found after a blank, so that Return sends", async () => {
	const application = await openSession();

	await type(application, "@nobody");
	expect(application.shows("No file or folder with this name")).toBe(true);

	await type(application, " knows");
	expect(application.count(LIST)).toBe(0);
	await press(application, "enter");
	expect(application.value(PROMPT)).toBe("");
});

test("opens nothing for an address, and nothing while an input method composes", async () => {
	const application = await openSession();

	await type(application, "me@lib");
	expect(application.count(LIST)).toBe(0);

	await press(application, "mod+a", "backspace");
	await application.compose(PROMPT, "@lib");
	expect(application.count(LIST)).toBe(0);
});

test("takes a mention away with one Backspace", async () => {
	const application = await openSession();

	await type(application, "See @lib");
	await press(application, "enter", "backspace");
	expect(application.value(PROMPT)).toBe("See @lib.rs");
	await press(application, "backspace");
	expect(application.value(PROMPT)).toBe("See ");
});

test("keeps the mention with the draft, in the queue and in the transcript, and sends the whole path", async () => {
	const first = await openSession();

	await type(first, "See @lib");
	await press(first, "enter");

	const application = await openSession({ storage: first.storage() });
	expect(application.value(PROMPT)).toBe("See @lib.rs ");

	// The caret of a draft that comes back is at its end.
	await press(application, "backspace", "backspace");
	expect(application.value(PROMPT)).toBe("See ");
	await type(application, "@lib");
	await press(application, "enter", "enter");

	// It waits for the turn, and a press brings it into the field again.
	await application.wait(600);
	await application.press("text:See @lib.rs");
	await application.wait(600);
	expect(application.value("label:Changing a queued message")).toBe("See @lib.rs");
	await press(application, "backspace");
	expect(application.value("label:Changing a queued message")).toBe("See ");
});

describe("the commands of the agent", () => {
	test("open with a slash that begins the message, and say what they do and take", async () => {
		const application = await openSession();

		await type(application, "/re");
		expect(rows(application).slice(0, 2)).toEqual([
			"> /review [branch]: Review the changes of this branch",
			"/release-notes <version>: Write the notes of the next release from the commits",
		]);

		await press(application, "down", "enter");
		expect([application.value(PROMPT), application.count(LIST)]).toEqual(["/release-notes ", 0]);
	});

	test("send one that is there whole with one Return", async () => {
		const application = await openSession();

		await type(application, "/review");
		expect(application.count(LIST)).toBe(1);
		await press(application, "enter");
		expect(application.value(PROMPT)).toBe("");
	});

	test("stay away from a path, from the rest of a message, and from an agent that has none", async () => {
		const application = await openSession();

		await type(application, "/etc/hosts");
		expect(application.count(LIST)).toBe(0);
		await press(application, "mod+a", "backspace");
		await type(application, "See /review");
		expect(application.count(LIST)).toBe(0);

		await application.press("text:Update the threat model >> nth=0");
		await type(application, "/");
		expect(application.count(LIST)).toBe(0);
	});
});

describe("in a new session", () => {
	test("looks in its project, and nowhere without one", async () => {
		const application = await openSession();

		await press(application, "mod+n");
		await type(application, "@engine");
		expect(rows(application)).toHaveLength(2);
		await press(application, "escape", "mod+a", "backspace");

		await application.press("id:projectPicker");
		await application.press("text:No project");
		await type(application, "@engine");
		expect(application.count(LIST)).toBe(0);
	});
});

test("has rows for a finger on a phone", async () => {
	const application = await open("./drafts.tsx", { ...PHONE });

	await application.press("text:Run plugins in JavaScript >> nth=0");
	await application.press(PROMPT);
	await application.type(PROMPT, "@engine");
	await application.waitFor(LIST);
	expect(application.layout("role:option >> nth=0")?.height ?? 0).toBeGreaterThanOrEqual(44);
	await application.press("text:engine.rs");
	expect(application.value(PROMPT)).toBe("@engine.rs ");
});
