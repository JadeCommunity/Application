import type { App } from "nsh/test";

import { expect, open, test } from "nsh/test";

import { pressRun } from "./runs";

const WINDOW = { platform: "macos", width: 720, height: 780 } as const;

const COMMAND =
	"bun test packages/components --coverage --coverage-reporter=lcov --coverage-dir=.reports/components && bun run report:coverage --open";

async function openSession(title: string): Promise<App> {
	const application = await open("./wide.tsx", WINDOW);
	await application.press(`text:${title} >> nth=0`);

	return application;
}

/** Opens a session whose agent only ran tools, with a line for each of them. */
async function openSteps(title: string): Promise<App> {
	const application = await openSession(title);
	await pressRun(application);

	return application;
}

function sides(application: App, selector: string): { left: number; right: number } {
	const frame = application.layout(selector);

	if (frame === null) throw new Error(`Nothing matches ${selector}`);

	return { left: frame.x, right: frame.x + frame.width };
}

const LAST_CELL = "text:/^In every session/";

test("copies all of a block of code with its button", async () => {
	const application = await openSession("Wide answer");

	await application.press("label:Copy the code >> nth=0");
	expect(application.clipboard()).toBe(`${COMMAND}\nls`);
	expect(application.count("label:Copied")).toBe(1);

	await application.wait(1600);
	expect(application.count("label:Copied")).toBe(0);
});

test("scrolls a wide table with the keyboard, up to its last column and back", async () => {
	const application = await openSession("Wide answer");
	const table = sides(application, "id:table >> nth=0");
	const start = sides(application, LAST_CELL);
	expect(start.left).toBeGreaterThan(table.right);

	// The first stop before the composer is the link in the table, and the table itself is before that.
	await application.press("label:Prompt");
	await application.keyboard.press("shift+tab");
	await application.keyboard.press("shift+tab");
	await application.keyboard.press("home");
	await application.keyboard.press("right");
	expect(sides(application, LAST_CELL).left).toBe(start.left - 80);

	await application.keyboard.press("end");
	expect(sides(application, LAST_CELL).right).toBeLessThanOrEqual(table.right);

	await application.keyboard.press("home");
	expect(sides(application, LAST_CELL)).toEqual(start);
});

test("opens a command to all of it, with its lines, also when it has no output", async () => {
	const application = await openSteps("Long commands");
	const whole = `rm -rf .reports &&\n  ${COMMAND}`;

	await application.press(`role:button[${COMMAND}]`);
	expect(application.layout("id:wholeTitle")).toMatchObject({ clipped: false });
	expect(application.shows("text:12 tests passed")).toBe(true);

	await application.press(`role:button[${COMMAND}]`);
	expect(application.count("id:wholeTitle")).toBe(0);

	// The keyboard goes back from the composer to the last command.
	await application.press("label:Prompt");
	await application.keyboard.press("shift+tab");
	await application.keyboard.press("space");
	expect(application.count("id:wholeTitle")).toBe(1);
	expect(application.texts()).toContain(whole);
});

test("opens a command with all its lines, and does not repeat the words about it", async () => {
	const application = await openSteps("Whole commands");
	const command = `cd src &&\n  ${COMMAND} |\n\ttail -5`;

	for (const line of ["Run the tests: bun, tail", "/^cd src && bun test/"]) {
		await application.press(`role:button[${line}]`);
		expect([line, application.texts().includes(command)]).toEqual([line, true]);
		expect([line, application.count("id:commandWords"), application.count("id:wholeTitle")]).toEqual([line, 0, 0]);
		await application.press(`role:button[${line}]`);
	}
});

test("copies all of a command that scrolls, and says how much of it the host left out", async () => {
	const application = await openSteps("Whole commands");

	await application.press("role:button[Write the numbers]");
	expect(application.layout("id:command")?.height).toBe(320);
	expect(application.shows("text:/68,942 characters are missing here/")).toBe(true);

	await application.drag("text:/^cat > numbers.txt/", { x: 100, y: 10 });
	await application.keyboard.press("mod+a");
	await application.keyboard.press("mod+c");
	expect(application.clipboard()).toHaveLength(131_072);
});

test("scrolls a high command with the keyboard, up to its end and back", async () => {
	const application = await openSteps("Whole commands");
	const text = "text:/^cat > numbers.txt/";

	await application.press("role:button[Write the numbers]");
	const start = application.layout(text)?.y ?? 0;

	// The first stop before the composer is the button that goes to the last message.
	await application.press("label:Prompt");
	await application.keyboard.press("shift+tab");
	await application.keyboard.press("shift+tab");
	await application.keyboard.press("end");
	expect(application.layout(text)?.y).toBeLessThan(start - 1000);

	await application.keyboard.press("home");
	expect(application.layout(text)?.y).toBe(start);
});

test("wraps a long line of a change, and says when more lines are under the edge", async () => {
	const application = await openSteps("Long changed lines");

	await application.press("role:button[Edit src/list.ts]");
	const change = sides(application, "id:change");
	expect(sides(application, "text:/^const rows/ >> nth=0").right).toBeLessThanOrEqual(change.right);
	expect(application.count("id:changeGoesOn")).toBe(0);

	await application.press("role:button[Edit src/list.ts]");
	await application.press("role:button[Edit src/many.ts]");
	expect(application.count("id:changeGoesOn")).toBe(1);

	await application.scroll("id:change", 100_000);
	expect(application.count("id:changeGoesOn")).toBe(0);
});

test("scrolls a line that is too long to wrap with the keyboard, up to its end and back", async () => {
	const application = await openSteps("Long changed lines");
	const last = "text:/read.3,4.$/";

	await application.press("role:button[Edit src/bundle.min.js]");
	await application.press("label:Prompt");

	// The lines are a stop of their own, for the keys up and down, and what scrolls sideways is around them.
	await application.keyboard.press("shift+tab");
	await application.keyboard.press("shift+tab");
	expect(application.count("id:changeRing")).toBe(1);

	const box = sides(application, "id:changeBox");
	expect(sides(application, last).right).toBeGreaterThan(box.right);

	await application.keyboard.press("end");
	const end = sides(application, last).right;
	expect(end).toBeLessThanOrEqual(box.right);
	expect(end).toBeGreaterThan(box.right - 60);

	await application.keyboard.press("home");
	expect(sides(application, "id:change").left).toBe(box.left + 1);
});

test("opens the web page of a link in a table", async () => {
	const application = await openSession("Wide answer");

	await application.press("text:/^In every session/ >> text:session");
	expect(application.openedUrls()).toEqual(["https://example.com/session"]);
});

test("keeps the height of an answer as it ends, when its code and its tables get a room of their own", async () => {
	const application = await openSession("Growing");

	// The transcript follows its end, so only the way from the first line of the answer to its last one tells.
	const height = () =>
		(application.layout("text:The end of the answer.")?.y ?? 0) - (application.layout("text:The tests pass:")?.y ?? 0);

	for (const length of [100, 400, 2000]) await application.host.send("write", length);

	expect([application.count("id:table"), application.count("id:codeBlock")]).toEqual([0, 0]);

	const growing = height();
	expect(growing).toBeGreaterThan(200);

	await application.host.send("endTurn");
	expect([application.count("id:table"), application.count("id:codeBlock")]).toEqual([2, 2]);
	expect(height()).toBe(growing);
});
