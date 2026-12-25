import type { ToolCall } from "jade-client";
import type { App, OpenOptions } from "nsh/test";

import { expect, open, test } from "nsh/test";

import { pressRun, readLines } from "./runs";

/** The clock moves only with the steps of the test, so that a step stays on the line for as long as it says. */
const WINDOW = { platform: "macos", width: 1200, height: 780, clock: {} } as const;
const LINE = "id:runLine";
const TEXT = "I look at how the list keeps its place while the answer grows, and at what moves it.";

/** The session whose agent the test plays. */
async function openGrowing(options?: OpenOptions): Promise<App> {
	const application = await open("./transcripts.tsx", { ...WINDOW, ...options });
	await application.press("text:Growing >> nth=0");

	return application;
}

/** The agent calls a tool, or a call goes on. */
const say = (application: App, identifier: string, changes: Partial<ToolCall>) =>
	application.host.send("change", { identifier, ...changes });

const command = (text: string, description?: string): Partial<ToolCall> => ({
	category: "execute",
	command: { text, description },
});

/** What a screen reader says of the line of the run. */
const label = (application: App) => application.accessibility(LINE)?.name;

const topOf = (application: App, selector: string) => application.layout(selector)?.y ?? 0;

test("shows the step of this moment, and what the run did once it is over", async () => {
	const application = await openGrowing();

	await say(application, "a", { ...command("bun test | tail -4", "Run the tests"), status: "running" });
	expect(application.shows("id:runLine >> text:Run the tests")).toBe(true);

	expect(["bun", "tail"].map((name) => application.count(`id:commandParts >> text:${name}`))).toEqual([1, 1]);

	await say(application, "a", { status: "completed" });

	await say(application, "b", {
		title: "Read src/list.ts",
		category: "read",
		locations: ["src/list.ts"],
		status: "running",
	});

	await application.wait(500);
	expect(application.shows("id:runLine >> text:Reading")).toBe(true);
	expect([application.shows("text:src/list.ts"), application.shows("text:2 steps")]).toEqual([true, true]);

	// The last step stays for a moment, and then the agent only thinks about the next one.
	await say(application, "b", { status: "completed" });
	await application.wait(500);
	expect(application.shows("id:runLine >> text:Read")).toBe(true);
	await application.wait(1500);
	expect(application.shows("id:runLine >> text:Working")).toBe(true);

	await application.host.send("endTurn");
	expect(label(application)).toBe("Ran 1 command, read 1 file");
	expect(application.count("id:commandParts >> text:bun")).toBe(1);
});

test("shows a step for a moment before the next one, so that none only flashes", async () => {
	const application = await openGrowing();
	const shows = (name: string) => application.shows(`id:runLine >> text:${name}`);
	const start = (name: string) => say(application, name, { ...command("ls", name), status: "running" });

	await start("One");
	await application.wait(500);

	// What the test sends ends with the motion of the line, which takes 150 ms.
	await start("Two");
	expect(shows("Two")).toBe(true);

	await start("Three");
	await application.wait(100);
	await start("Four");
	await application.wait(100);
	expect(shows("Two")).toBe(true);

	// It had its 400 ms, and the step that came and went meanwhile never shows.
	await application.wait(100);
	expect(shows("Four")).toBe(true);
});

for (const { locale, failed, asks, summary } of [
	{ locale: "en-US", failed: "1 failed", asks: "Waiting for permission", summary: "Ran 1 command" },
	{ locale: "pt-BR", failed: "1 falhou", asks: "Aguarda permissão", summary: "Rodou 1 comando" },
])
	test(`shows a failure and a step that waits without opening anything, in ${locale}`, async () => {
		const application = await openGrowing({ locale });

		await say(application, "a", { ...command("bun test", "Run the tests"), status: "failed" });
		await say(application, "b", { ...command("git push", "Push the branch"), status: "pending" });
		await application.host.send("ask");

		for (const text of [failed, "Run the tests: bun", asks, "Push the branch"])
			expect([text, application.shows(`id:runLine >> text:${text}`)]).toEqual([text, true]);

		expect(label(application)).toBe(`${summary}, Push the branch: git, ${asks}, ${failed}: Run the tests: bun`);

		// Open, it says both again on the lines of the steps.
		await pressRun(application);
		expect(application.shows(`id:stepTree >> text:${asks.toLowerCase()}`)).toBe(true);
		expect([
			application.shows(`id:runLine >> text:${failed}`),
			application.shows(`id:runLine >> text:${asks}`),
		]).toEqual([true, true]);
	});

test("is the step when there is only one, which stays open as others follow it", async () => {
	const application = await openGrowing();
	const output = [{ type: "text" as const, text: "12 tests passed" }];

	await say(application, "a", { ...command("bun test"), content: output });
	expect(label(application)).toBe("bun test");

	await pressRun(application);
	expect([application.shows("text:12 tests passed"), readLines(application)]).toEqual([true, ["bun test *"]]);

	await say(application, "b", command("git status"));
	expect(application.shows("text:12 tests passed")).toBe(true);
	expect(readLines(application).slice(1)).toEqual(["bun test *", "git status"]);
});

test("leaves the line to the first tool of a script, and shows the script when none comes for a second", async () => {
	const application = await openGrowing();
	const place = topOf(application, LINE);

	await say(application, "script", { title: "codemode", category: "runTools", status: "pending" });
	expect(application.shows("id:runLine >> text:Working")).toBe(true);

	await application.wait(1100);
	expect(application.shows("id:runLine >> text:Run a script")).toBe(true);

	await say(application, "script", { status: "running" });
	await say(application, "a", { ...command("ls", "List the files"), parent: "script", status: "running" });
	await application.wait(500);
	expect(application.shows("id:runLine >> text:List the files")).toBe(true);

	// It fails by itself, which its tool does not say.
	await say(application, "a", { status: "completed" });
	await say(application, "script", { status: "failed" });
	expect(application.shows("id:runLine >> text:1 failed")).toBe(true);
	expect(topOf(application, LINE)).toBeGreaterThanOrEqual(place);
});

test("has the tools of a script and of another agent one level deeper", async () => {
	const application = await open("./transcripts.tsx", WINDOW);
	await application.press("text:Scripts >> nth=0");
	for (let run = 0; run < 3; run += 1) await pressRun(application, run);

	const left = (text: string) => application.layout(`id:stepTree >> text:/^${text}/ >> nth=0`)?.x ?? 0;

	expect(left("Read list.ts") - left("Ran a script")).toBe(22);
	expect(left("Read stops.ts") - left("Check the count")).toBe(22);
	expect(left("Check the count")).toBe(left("Ran a script"));
});

test("opens where it is, also at the end of the transcript and while steps come", async () => {
	const application = await openGrowing({ height: 480 });
	for (let piece = 0; piece < 6; piece += 1) await application.host.send("say", `${piece}: ${TEXT}\n\n`);
	await application.host.send("call", 30);

	const place = topOf(application, LINE);
	const places = new Set<number>();

	await application.press(LINE);

	for (let moment = 0; moment < 10; moment += 1) {
		await application.host.send("call", 1);
		await application.wait(40);
		places.add(topOf(application, LINE));
	}

	expect([...places]).toEqual([place]);
	expect(readLines(application)[1]).toBe("22 earlier steps");
});

test("has a way to the end when what opens is the first thing that does not fit, and then follows it", async () => {
	const application = await openGrowing({ height: 480 });
	const toEnd = "label:Go to the last message";

	await application.host.send("call", 12);
	const place = topOf(application, LINE);
	expect(application.count(toEnd)).toBe(0);

	await pressRun(application);
	expect([topOf(application, LINE), application.count(toEnd)]).toEqual([place, 1]);

	await application.press(toEnd);
	await application.host.send("call", 3);
	expect([application.shows("text:Step 15"), application.count(toEnd)]).toEqual([true, 0]);
});

test("opens in 300 ms, however often a piece of a thought comes", async () => {
	const application = await openGrowing();
	await application.host.send("call", 4);
	for (let piece = 0; piece < 4; piece += 1) await application.host.send("think", `${TEXT}\n\n`);
	await application.wait(900);

	const heightOf = () => application.layout("id:stepTree")?.height ?? 0;
	const closed = heightOf();

	await application.press(LINE);

	for (let piece = 0; piece < 8; piece += 1) {
		await application.host.send("think", "And more. ");
		await application.wait(40);
	}

	const open = heightOf();
	await application.wait(600);
	expect([open - closed, heightOf()]).toEqual([5 * 28, open]);
});

test("opens and closes at once for a person who asks for less motion", async () => {
	const application = await openGrowing({ reducedMotion: true });
	await application.host.send("call", 5);

	await application.press(LINE);
	expect(application.layout("id:stepTree")?.height).toBe(5 * 28);

	await application.press(LINE);
	expect([application.layout("id:stepTree")?.height ?? 0, readLines(application).length]).toEqual([0, 1]);
});

test("gives the keyboard the first of the steps that come in, when the line of the earlier ones goes away", async () => {
	const application = await openGrowing();
	await application.host.send("call", 14);
	await pressRun(application);

	// From the composer back over the 8 steps, to the line of the earlier ones.
	await application.press("label:Prompt");
	for (let stop = 0; stop < 9; stop += 1) await application.keyboard.press("shift+tab");
	await application.keyboard.press("enter");
	expect(application.count("id:earlierSteps")).toBe(0);

	await application.keyboard.press("space");
	expect(readLines(application)[1]).toBe("Step 1 *");
});

test("names the programs of a command only where there is room, and never for less than all of it", async () => {
	const parts = "id:runLine >> id:commandParts";

	const [wide, narrow] = [await openGrowing(), await openGrowing({ width: 720, height: 480 })];

	for (const application of [wide, narrow])
		await say(application, "a", command("bun test && git status", "Run the tests"));

	expect([wide, narrow].map((application) => application.shows(parts))).toEqual([true, false]);

	await say(wide, "a", command("bun test && $(cat next.txt)", "Run what comes next"));
	expect(wide.count(parts)).toBe(0);
});

test("marks the characters of a command that nobody would see", async () => {
	const application = await openGrowing();

	await say(application, "a", { ...command("ls \u202Egpj.exe"), status: "running" });
	expect(application.shows("text:ls ⟨U+202E⟩gpj.exe")).toBe(true);
});
