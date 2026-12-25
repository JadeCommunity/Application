import type { App, OpenOptions } from "nsh/test";

import { expect, open, test } from "nsh/test";

import { pressRun, readLines } from "./runs";

const WINDOW = { platform: "macos", width: 1200, height: 780 } as const;

async function openSession(title: string, options?: OpenOptions): Promise<App> {
	const application = await open("./transcripts.tsx", { ...WINDOW, ...options });

	await application.press(`text:${title} >> nth=0`);

	return application;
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
	await pressRun(application);

	expect(application.count("role:button[Read src/list.ts]")).toBe(0);
	expect(application.count("label:Read src/list.ts")).toBe(1);
	expect(application.count("id:openingArrow")).toBe(3);
});

const LONG_RUN = "Ran 2 commands, read 4 files, changed 1 file, searched once, 1 failed: bun test list";

test("sums a run up on one line, which opens to a line for each step", async () => {
	const application = await openSession("Long run");
	expect(readLines(application)).toEqual(["Thought", LONG_RUN]);

	await pressRun(application, 1);
	expect(readLines(application)).toEqual([
		"Thought",
		`${LONG_RUN} *`,
		"Read src/list.ts",
		"Read src/room.ts",
		"Read src/stops.ts",
		"Read src/motion.ts",
		"Search for scrollToEnd",
		"bun test list, failed",
		"Thought",
		"Edit src/room.ts",
		"bun test list",
	]);

	await pressRun(application, 1);
	expect(readLines(application)).toEqual(["Thought", LONG_RUN]);
});

test("shows the last steps of a long run first, and those before them with a press", async () => {
	const application = await openSession("Growing");
	const steps = (first: number) => Array.from({ length: 51 - first }, (_, index) => `Step ${first + index}`);

	await application.host.send("call", 50);
	await pressRun(application);
	expect(readLines(application).slice(1)).toEqual(["42 earlier steps", ...steps(43)]);

	await application.press("id:earlierSteps");
	expect(readLines(application).slice(1)).toEqual(["12 earlier steps", ...steps(13)]);

	await application.press("id:earlierSteps");
	expect(readLines(application).slice(1)).toEqual(steps(1));
});

test("keeps what the person opened as the run grows, and when the run opens again", async () => {
	const application = await openSession("Growing");
	const output = "text:The output of Step 1";

	await application.host.send("call", 5);
	await pressRun(application);
	await application.press("role:button[Step 1]");
	await application.host.send("call", 40);
	expect([application.shows(output), readLines(application).length]).toEqual([true, 46]);

	await pressRun(application);
	expect(readLines(application)).toHaveLength(1);

	await pressRun(application);
	await application.press("id:earlierSteps");
	expect(readLines(application)[1]).toBe("Step 1 *");
});

test("opens a step with the keyboard, and keeps it open while another session is", async () => {
	const application = await openSession("Long run");
	const output = "text:1 test failed: keeps the end in sight";

	await pressRun(application, 1);

	// Tab goes from the last step to the composer, and back over the three steps after the one that failed.
	await application.press("label:Prompt");
	for (let stop = 0; stop < 4; stop += 1) await application.keyboard.press("shift+tab");
	await application.keyboard.press("space");
	expect(application.shows(output)).toBe(true);

	await application.keyboard.press("space");
	expect(application.shows(output)).toBe(false);
	await application.keyboard.press("enter");

	await application.press("text:Stopped >> nth=0");
	await application.press("text:Long run >> nth=0");
	expect([application.shows(output), readLines(application)[1]]).toEqual([true, `${LONG_RUN} *`]);
});

test("shows what a step changed, and only names a file that the step does not", async () => {
	const application = await openSession("Long run");
	expect([application.shows("text:+2"), application.shows("text:−1")]).toEqual([true, true]);

	await pressRun(application, 1);
	await application.press("role:button[Edit src/room.ts]");
	expect(application.count("id:change")).toBe(1);
	expect(application.shows("text:src/room.ts")).toBe(false);

	await application.press("text:Large output >> nth=0");
	await pressRun(application);
	await application.press("role:button[Change two files]");
	expect(application.count("id:change")).toBe(2);
	for (const path of ["src/one.ts", "src/new.ts"]) expect(application.shows(`text:${path}`)).toBe(true);
});

test("says that the agent used a tool when it gives the name of that and nothing else", async () => {
	const application = await openSession("Other tools");
	await pressRun(application);

	expect(readLines(application).slice(1)).toEqual([
		"Use the tool web_search",
		"Use the tool create_issue of github",
		"Ask which color to use",
		"ls",
	]);
});

test("keeps a thought and the command of a script open together, while the agent thinks again", async () => {
	const application = await openSession("Growing");
	const command = "cd src &&\n  bun test list";
	const line = "It ran the tests of the list, and the first one of them fails for the place that it keeps.\n\n";

	await application.host.send("think", "The tests say it.");
	await application.host.send("change", { identifier: "script", category: "runTools" });
	await application.host.send("change", {
		identifier: "script/1",
		title: "Run cd src &&",
		category: "execute",
		parent: "script",
		command: { text: command },
		content: [{ type: "text", text: "1 test failed" }],
	});

	await pressRun(application);
	await application.press("role:button[cd src && bun test list]");
	await application.press("role:button[Thought]");
	expect(readLines(application).slice(1)).toEqual(["Thought *", "cd src && bun test list *"]);
	expect(application.texts()).toContain(command);

	for (const text of ["The tests say it.", "1 test failed"])
		expect([text, application.shows(`text:${text}`)]).toEqual([text, true]);

	// The excerpt of the next thought opens under both, by itself.
	for (let piece = 0; piece < 8; piece += 1) await application.host.send("think", line);

	await application.waitFor("id:thoughtExcerpt");
	expect(readLines(application).slice(1)).toEqual(["Thought *", "cd src && bun test list *", "Thinking"]);

	await application.press("role:button[cd src && bun test list]");
	expect(readLines(application).slice(1)).toEqual(["Thought *", "cd src && bun test list", "Thinking"]);
});

test("draws only what is in sight of an output of 50,000 lines and of a change of 5,000", async () => {
	const application = await openSession("Large output");

	await pressRun(application);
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

	// The line of a run says it by itself, and the transcript has one mark for it.
	await application.host.send("call", 1);
	expect([application.count("id:turnStatus"), application.count("id:transcript >> id:workingMark")]).toEqual([0, 1]);

	await application.host.send("say", "Done.");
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
	expect(bottomOf(application, "id:runLine")).toBeLessThan(application.layout("id:composer")?.y ?? 0);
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
	const step = "id:runLine";
	const top = () => application.layout(step)?.y;

	for (let piece = 0; piece < 5; piece += 1) await application.host.send("say", `${piece}: ${LINE}\n\n`);
	await application.host.send("call", 5);
	const place = top();

	await pressRun(application);
	expect([top(), application.count(TO_END)]).toEqual([place, 1]);

	await application.host.send("say", "The end. ");
	expect(top()).toBe(place);

	await application.press(TO_END);
	await application.host.send("say", `${LINE}\n\nThe last line.`);
	expect(isInSight(application, "The last line.")).toBe(true);
});

test("keeps the line that the keyboard reaches clear of the composer", async () => {
	const application = await openSession("Long run", { width: 720, height: 480 });

	await pressRun(application, 1);
	await application.press("label:Prompt");
	await application.keyboard.press("shift+tab");
	await application.keyboard.press("shift+tab");

	// The last step was behind the composer, because what opened held its place.
	const composer = application.layout("id:composer")?.y ?? 0;
	expect(bottomOf(application, "role:button[bun test list]")).toBeLessThan(composer);
});
