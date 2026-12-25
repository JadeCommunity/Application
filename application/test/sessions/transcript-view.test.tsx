import type { ToolCall } from "../../src/sessions/transcript";
import type { AccessibilityNode, App, OpenOptions } from "nsh/test";

import { expect, open, test } from "nsh/test";

const WINDOW = { platform: "macos", width: 1200, height: 780 } as const;

async function openSession(title: string, options?: OpenOptions): Promise<App> {
	const application = await open("./transcripts.tsx", { ...WINDOW, ...options });

	await application.press(`text:${title} >> nth=0`);

	return application;
}

function readable(node: AccessibilityNode | null): AccessibilityNode[] {
	return node === null ? [] : [node, ...node.children.flatMap(readable)];
}

/** The steps of the transcript, as screen readers read them. An open one ends with "*". */
function steps(application: App): string[] {
	return readable(application.accessibility()).flatMap(({ role, name, expanded }) =>
		role === "button" && expanded !== undefined && !name.startsWith("Settled") && !name.includes(": ")
			? [expanded ? `${name} *` : name]
			: [],
	);
}

function bottomOf(application: App, selector: string): number {
	const frame = application.layout(selector);

	return (frame?.y ?? 0) + (frame?.height ?? 0);
}

/** Whether a text shows between the header and the composer. */
function isInSight(application: App, text: string): boolean {
	const frame = application.layout(`text:${text}`);
	const top = application.layout("id:transcript")?.y ?? 0;
	const end = application.layout("id:composer")?.y ?? 0;

	return frame !== null && frame.y >= top && frame.y + frame.height <= end;
}

const TO_END = "label:Go to the last message";

test("has an arrow on each line that opens, and none on a line that has nothing to open", async () => {
	const application = await open("./wide.tsx", WINDOW);
	await application.press("text:Long commands >> nth=0");

	expect(application.count("role:button[Read src/list.ts]")).toBe(0);
	expect(application.count("label:Read src/list.ts")).toBe(1);
	expect(application.count("id:openingArrow")).toBe(2);
});

test("has an arrow on each step of a run, and on the line of the earlier ones", async () => {
	const application = await open("./transcripts.tsx", WINDOW);

	await application.press("text:Long run >> nth=0");
	expect(application.count("id:openingArrow")).toBe(5);
});

test("shows the last steps of a long run, and all of them with a press", async () => {
	const application = await openSession("Long run");

	expect(steps(application)).toEqual([
		"Thought",
		"6 earlier steps, 1 failed",
		"Thought",
		"Edit src/room.ts",
		"bun test list",
	]);

	await application.press("text:6 earlier steps, 1 failed");
	expect(steps(application).slice(1, 8)).toEqual([
		"6 earlier steps, 1 failed *",
		"Read src/list.ts",
		"Read src/room.ts",
		"Read src/stops.ts",
		"Read src/motion.ts",
		"Search for scrollToEnd",
		"bun test list, failed",
	]);

	await application.press("text:6 earlier steps, 1 failed");
	expect(steps(application)).toHaveLength(5);
});

test("keeps a step that the person opened in sight as the run grows, until they close it", async () => {
	const application = await openSession("Growing");
	const output = "text:The output of Step 1";

	await application.host.send("call", 5);
	await application.press("role:button[Step 1]");
	await application.host.send("call", 5);
	expect(application.shows(output)).toBe(true);
	expect(steps(application)).toHaveLength(10);

	await application.press("role:button[Step 1]");
	expect(steps(application)[0]).toBe("7 earlier steps");

	// Enough steps before one that is open are still behind the line.
	await application.press("role:button[Step 9]");
	await application.host.send("call", 5);
	expect(steps(application).slice(0, 2)).toEqual(["8 earlier steps", "Step 9 *"]);
});

test("puts the first steps away with a press, also when one of them is open", async () => {
	const application = await openSession("Long run");

	await application.press("text:6 earlier steps, 1 failed");
	await application.press("role:button[Read src/list.ts]");
	expect(steps(application)).toContain("Read src/list.ts *");
	expect(steps(application)).toContain("6 earlier steps, 1 failed *");

	await application.press("text:6 earlier steps, 1 failed");
	expect(steps(application)).toHaveLength(5);
});

test("opens a step with the keyboard, and keeps it open while another session is", async () => {
	const application = await openSession("Long run");

	await application.press("text:6 earlier steps, 1 failed");

	// Tab goes from the last step to the composer, and back over the three steps after the one that failed.
	await application.press("label:Prompt");
	for (let stop = 0; stop < 4; stop += 1) await application.keyboard.press("shift+tab");
	await application.keyboard.press("space");
	expect(application.shows("text:1 test failed: keeps the end in sight")).toBe(true);

	await application.keyboard.press("space");
	expect(application.shows("text:1 test failed: keeps the end in sight")).toBe(false);
	await application.keyboard.press("enter");

	await application.press("text:Stopped >> nth=0");
	await application.press("text:Long run >> nth=0");
	expect(application.shows("text:1 test failed: keeps the end in sight")).toBe(true);
	expect(steps(application)).toContain("6 earlier steps, 1 failed *");
});

test("shows what a step changed, and only names a file that the step does not", async () => {
	const application = await openSession("Long run");
	expect([application.shows("text:+2"), application.shows("text:−1")]).toEqual([true, true]);

	await application.press("role:button[Edit src/room.ts]");
	expect(application.count("id:change")).toBe(1);
	expect(application.shows("text:src/room.ts")).toBe(false);

	await application.press("text:Large output >> nth=0");
	await application.press("role:button[Change two files]");
	expect(application.count("id:change")).toBe(2);
	for (const path of ["src/one.ts", "src/new.ts"]) expect(application.shows(`text:${path}`)).toBe(true);
});

test("says that the agent used a tool when it gives the name of that and nothing else", async () => {
	const application = await openSession("Other tools");

	expect(steps(application)).toEqual([
		"Use the tool web_search",
		"Use the tool create_issue of github",
		"Ask which color to use",
		"ls",
	]);
});

test("leaves a script blank for a second, and then shows it until it runs a tool", async () => {
	const application = await openSession("Growing");
	const say = (changes: Partial<ToolCall>) => application.host.send("change", { identifier: "script", ...changes });

	await say({ title: "codemode", category: "runTools", status: "pending" });
	const answer = () => application.layout("text:/is working/")?.y;
	const place = answer();
	expect(application.shows("text:Use the tool codemode")).toBe(false);

	await application.wait(1100);
	expect([application.shows("text:Use the tool codemode"), answer()]).toEqual([true, place]);

	// The first tool takes the place of the script, and nothing moves.
	await say({ title: "Run a script", status: "running" });
	await say({ identifier: "read", title: "Read list.ts", parent: "script", status: "running" });
	expect([application.shows("text:Run a script"), application.shows("text:Read list.ts")]).toEqual([false, true]);
	expect(answer()).toBe(place);

	await say({ status: "failed" });
	expect(application.shows("text:Run a script")).toBe(true);
});

test("shows at once a script that ended without a tool", async () => {
	const application = await openSession("Growing");

	await application.host.send("change", { identifier: "script", title: "Run a script", category: "runTools" });
	expect(application.shows("text:Run a script")).toBe(true);
});

test("keeps a thought and the command of a script open together, while the agent thinks again", async () => {
	const application = await openSession("Growing");
	const command = "cd src &&\n  bun test list";
	const line = "It ran the tests of the list, and the first one of them fails for the place that it keeps.\n\n";

	await application.host.send("think", "The tests say it.");
	await application.host.send("change", { identifier: "script", title: "Run a script", category: "runTools" });
	await application.host.send("change", {
		identifier: "script/1",
		title: command,
		category: "execute",
		parent: "script",
		blocks: [{ kind: "text", text: "1 test failed" }],
	});

	await application.press("role:button[cd src && bun test list]");
	await application.press("role:button[Thought]");
	expect(steps(application)).toEqual(["Thought *", "cd src && bun test list *"]);
	expect(application.texts()).toContain(command);

	for (const text of ["The tests say it.", "1 test failed"])
		expect([text, application.shows(`text:${text}`)]).toEqual([text, true]);

	// The excerpt of the next thought opens under both, by itself.
	for (let piece = 0; piece < 8; piece += 1) await application.host.send("think", line);

	await application.waitFor("id:thoughtExcerpt");
	expect(steps(application)).toEqual(["Thought *", "cd src && bun test list *", "Thinking *"]);

	await application.press("role:button[cd src && bun test list]");
	expect(steps(application)).toEqual(["Thought *", "cd src && bun test list", "Thinking *"]);
	expect(application.count("id:wholeTitle")).toBe(0);
});

test("draws only what is in sight of an output of 50,000 lines and of a change of 5,000", async () => {
	const application = await openSession("Large output");

	await application.press("role:button[cat host.log]");
	expect(application.layout("id:output")?.height).toBe(320);
	expect(application.count("text:/the host started a session/")).toBeLessThan(20);

	await application.press("role:button[cat host.log]");
	await application.press("role:button[Rename in names.ts]");
	expect(application.layout("id:change")?.height).toBeLessThanOrEqual(384);
});

for (const { locale, stopped, look } of [
	{ locale: "en-US", stopped: "Claude Code was stopped before it finished.", look: "Look for agents again" },
	{ locale: "pt-BR", stopped: "Claude Code parou antes de terminar.", look: "Procurar agentes de novo" },
])
	test(`says why a turn ended without its answer, in ${locale}`, async () => {
		const application = await openSession("Stopped", { locale });
		expect(application.shows(`text:${stopped}`)).toBe(true);

		await application.press("text:Not signed in >> nth=0");

		// The command in it is drawn as code, without its marks.
		expect(application.shows("text:/^Claude Code is not signed in\\. Sign in on the host with claude auth/")).toBe(
			true,
		);

		expect(application.shows("text:/run claude auth login/")).toBe(true);

		// The button that the text names, and the caret is back in the composer after it.
		await application.press(`role:button[${look}]`);
		await application.keyboard.press("a");
		expect(application.value("label:Prompt")).toBe("a");

		// A turn that ended with its answer needs no word.
		await application.press("text:Long run >> nth=0");
		expect(application.count("id:turnStatus")).toBe(0);
	});

test("says that the agent works, until its turn ends", async () => {
	const application = await openSession("Growing");
	expect(application.shows("text:Claude Code is working")).toBe(true);

	await application.host.send("endTurn");
	expect(application.count("id:turnStatus")).toBe(0);
});

const LINE = "A line of the answer that is long enough to need more than one line of the window, so that it grows. ";

test("keeps the end of an answer in sight while it comes", async () => {
	const application = await openSession("Growing");

	for (let piece = 0; piece < 30; piece += 1) await application.host.send("say", `${piece}: ${LINE}\n\n`);

	expect(isInSight(application, `/^29: /`)).toBe(true);
	expect(application.count(TO_END)).toBe(0);

	await application.host.send("call", 8);
	expect(isInSight(application, "/^Claude Code is working/")).toBe(true);
	expect(steps(application)[0]).toBe("5 earlier steps");
});

test("leaves a person who scrolled up where they are, and brings them back to the end with a press", async () => {
	const application = await openSession("Growing");
	for (let piece = 0; piece < 30; piece += 1) await application.host.send("say", `${piece}: ${LINE}\n\n`);

	await application.scroll("id:transcript", -500);
	const place = bottomOf(application, "text:/^20: /");
	expect(application.count(TO_END)).toBe(1);

	for (let piece = 30; piece < 40; piece += 1) await application.host.send("say", `${piece}: ${LINE}\n\n`);
	expect(bottomOf(application, "text:/^20: /")).toBe(place);

	await application.press(TO_END);
	expect(isInSight(application, "/^39: /")).toBe(true);
	expect(application.count(TO_END)).toBe(0);

	// The press gives the caret to the composer.
	await application.keyboard.press("a");
	expect(application.value("Prompt")).toBe("a");

	// The end is followed again.
	await application.host.send("say", "40: the last one");
	expect(isInSight(application, "/^40: /")).toBe(true);
});

test("keeps a step where it is when it opens at the end, and follows the end again once the person is there", async () => {
	const application = await openSession("Growing", { height: 480 });
	const step = "role:button[Step 6]";
	const top = () => application.layout(step)?.y;

	for (let piece = 0; piece < 5; piece += 1) await application.host.send("say", `${piece}: ${LINE}\n\n`);
	await application.host.send("call", 5);
	const place = top();

	await application.press(step);
	expect([top(), application.count(TO_END)]).toEqual([place, 1]);

	await application.host.send("say", "The end. ");
	expect(top()).toBe(place);

	await application.press(TO_END);
	await application.host.send("say", `${LINE}\n\nThe last line.`);
	expect(isInSight(application, "The last line.")).toBe(true);
});

test("keeps the line that the keyboard reaches clear of the composer", async () => {
	const application = await openSession("Long run", { width: 720, height: 480 });

	await application.press("text:6 earlier steps, 1 failed");
	await application.press("label:Prompt");
	await application.keyboard.press("shift+tab");
	await application.keyboard.press("shift+tab");

	// The last step was behind the composer, because what opened held its place.
	const composer = application.layout("id:composer")?.y ?? 0;
	expect(bottomOf(application, "role:button[bun test list]")).toBeLessThan(composer);
});
