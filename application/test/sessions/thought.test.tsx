import type { App, OpenOptions } from "nsh/test";

import { describe, expect, open, test } from "nsh/test";

import { createParagraphReader } from "../../src/components/molecules/thought-excerpt/paragraphs";
import { formatDuration } from "../../src/sessions/format";
import { pressRun } from "./runs";

const WINDOW = { platform: "macos", width: 1200, height: 780 } as const;
const EXCERPT = "id:thoughtExcerpt";
const LINE = "I look at how the list keeps its place while the answer grows, and at what moves it.";

/** The session whose agent the test plays. */
async function openGrowing(options?: OpenOptions): Promise<App> {
	const application = await open("./transcripts.tsx", { ...WINDOW, ...options });
	await application.press("text:Growing >> nth=0");

	return application;
}

/** The agent thinks, in pieces, until its excerpt shows. */
async function think(application: App) {
	for (let piece = 0; piece < 12; piece += 1) await application.host.send("think", `${piece}: ${LINE}\n\n`);

	await application.waitFor(EXCERPT);
	await application.wait(400);
}

const isExpanded = (application: App, title: string) =>
	application.accessibility(`role:button[${title}]`)?.expanded ?? undefined;

test("shows the last lines of a thought while the agent writes it, and closes them after it", async () => {
	const application = await openGrowing();
	await think(application);

	expect(application.layout(EXCERPT)?.height).toBe(100);
	expect(application.count("role:button[Thinking]")).toBe(1);
	expect(application.layout("text:/^11: /")?.clipped).toBe(false);

	await application.host.send("endTurn");
	await application.waitFor(EXCERPT, { state: "gone" });
	expect(isExpanded(application, "Thought")).toBe(false);
	expect(application.count("role:button[Thinking]")).toBe(0);
});

for (const [locale, titles] of [
	["en-US", ["Thought for 6 s", "Thought for less than a second", "Thought for 2 min 5 s"]],
	["pt-BR", ["Pensou por 6 s", "Pensou por menos de um segundo", "Pensou por 2 min 5 s"]],
] as const)
	test(`says how long a thought took, in ${locale}`, async () => {
		const application = await open("./transcripts.tsx", { ...WINDOW, locale });
		await application.press("text:Scripts >> nth=0");

		// One of them is alone in its run, whose line it is.
		for (let place = 0; place < 3; place += 1) await pressRun(application, place);

		for (const title of titles) expect([title, application.count(`role:button[${title}]`)]).toEqual([title, 1]);
	});

test("writes a duration as a person says it", () => {
	expect([0, 999, 1000, 1499, 59_400, 59_600, 60_000, 125_000, 4_503_000].map(formatDuration)).toEqual([
		"less than a second",
		"less than a second",
		"1 s",
		"1 s",
		"59 s",
		"1 min",
		"1 min",
		"2 min 5 s",
		"75 min 3 s",
	]);
});

test("opens and closes at once for a person who asks for less motion", async () => {
	const application = await openGrowing({ reducedMotion: true });
	await think(application);
	await application.wait(1000);

	await application.host.send("endTurn");
	await application.wait(50);
	expect([application.count(EXCERPT), isExpanded(application, "Thought")]).toEqual([0, false]);
});

test("writes both states of a thought in Portuguese", async () => {
	const application = await openGrowing({ locale: "pt-BR" });
	await think(application);
	expect(application.count("role:button[Pensando]")).toBe(1);

	await application.host.send("endTurn");
	expect(application.count("role:button[Pensamento]")).toBe(1);
});

test("keeps a thought open that the person opened, and closed one that they closed", async () => {
	const application = await openGrowing();
	await think(application);

	// The whole of it shows in the place of its last lines, and goes on doing so after its end.
	await pressRun(application);
	expect([application.count(EXCERPT), application.shows("text:/^0: /")]).toEqual([0, true]);

	await application.host.send("call", 1);
	await application.wait(1200);
	expect([isExpanded(application, "Thought"), application.shows("text:/^0: /")]).toEqual([true, true]);

	await think(application);
	await application.press("role:button[Thinking]");
	await application.press("role:button[Thinking]");
	await application.host.send("think", LINE);
	await application.wait(600);
	expect([application.count(EXCERPT), isExpanded(application, "Thinking")]).toEqual([0, false]);
});

test("goes on with the next thought in the same room when it comes soon, and closes it when none does", async () => {
	const application = await openGrowing();
	await think(application);

	await application.host.send("call", 1);
	await application.wait(1500);
	expect([application.count(EXCERPT), application.shows("text:/^11: /")]).toEqual([1, true]);

	await think(application);
	expect([application.count(EXCERPT), application.count("text:/^11: /")]).toEqual([1, 1]);

	await application.host.send("call", 1);
	await application.wait(3500);
	expect(application.count(EXCERPT)).toBe(0);
});

test("closes the last lines with their thought in an open run, where the next step stands under them", async () => {
	const application = await openGrowing();
	await application.host.send("call", 1);
	await pressRun(application);
	await think(application);
	expect(application.count(EXCERPT)).toBe(1);

	await application.wait(1000);
	await application.host.send("call", 1);
	await application.wait(400);
	expect(application.count(EXCERPT)).toBe(0);
});

test("shows no excerpt of a thought that is short or comes in one piece", async () => {
	const application = await openGrowing();

	await application.host.send("think", "I read ");
	await application.host.send("think", "the file.");
	await application.wait(600);
	expect([application.count(EXCERPT), application.count("role:button[Thinking]")]).toEqual([0, 1]);

	await application.host.send("call", 1);
	await application.host.send("think", `${LINE}\n\n${LINE}`);
	await application.wait(600);
	expect(application.count(EXCERPT)).toBe(0);
});

test("leaves the excerpt to a person who reads in it, until they are at its end again", async () => {
	const application = await openGrowing();
	await think(application);

	await application.scroll(EXCERPT, -150);
	await application.host.send("call", 1);
	await application.wait(1500);

	// The next thought does not take its place under the eyes of the person.
	await think(application);
	expect([application.count(EXCERPT), application.layout("text:/^11: /")?.clipped]).toEqual([1, true]);

	await application.scroll(EXCERPT, 1000);
	await application.wait(100);
	expect(application.layout("text:/^11: /")?.clipped).toBe(false);
});

test("draws only what is in sight of a long thought", async () => {
	const application = await openGrowing();
	await think(application);

	await application.host.send("think", `A paragraph of a long thought. ${LINE}\n\n`.repeat(2000));
	expect(application.count("text:/^A paragraph of a long thought/")).toBeLessThan(30);
});

describe("the paragraphs of a thought", () => {
	const text = [
		"The first one,\nwith two lines.",
		"1. One\n\n   More of it.",
		"2. Two",
		"```ts\nconst one = 1;\n\nconst two = 2;\n```",
		"The last one.",
	].join("\n\n");

	test("end at an empty line, but not in code or in an item of a list", () => {
		expect(createParagraphReader()(text)).toEqual([
			"The first one,\nwith two lines.",
			"1. One\n\n   More of it.",
			"2. Two",
			"```ts\nconst one = 1;\n\nconst two = 2;\n```",
			"The last one.",
		]);
	});

	test("are the same however the text came", () => {
		const read = createParagraphReader();

		for (let length = 0; length <= text.length; length += 1) {
			const soFar = text.slice(0, length);
			expect(read(soFar)).toEqual(createParagraphReader()(soFar));
		}

		// Another text takes the place of the whole.
		expect(read("Something else.")).toEqual(["Something else."]);
	});

	test("end with a line when they get long", () => {
		const long = "A line of a long paragraph.\n".repeat(300);
		const paragraphs = createParagraphReader()(long);

		expect(paragraphs.length).toBeGreaterThan(3);
		expect(paragraphs.join("\n")).toBe(long.trimEnd());
	});
});
