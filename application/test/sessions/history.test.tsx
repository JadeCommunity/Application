import type { App, OpenOptions } from "nsh/test";

import { describe, expect, open, test } from "nsh/test";

import { pressRun } from "./runs";

const WINDOW = { platform: "macos", width: 1200, height: 780, clock: {} } as const;

const SHELL = "Draw the shell on NSH";
const MODEL = "Update the threat model";
const RUNNER = "Run plugins in JavaScript";

/** The first session is open, and the person opened each of the others after it. */
async function openAfter(titles: readonly string[], options?: OpenOptions): Promise<App> {
	const application = await open("../../src/samples.tsx", { ...WINDOW, ...options });

	for (const title of titles) await application.press(`text:${title} >> nth=0`);

	return application;
}

/** What each button says, or nothing for one that is dimmed. The first two buttons of the window are back and forward. */
function steps(application: App): (string | undefined)[] {
	return [0, 1].map((index) => {
		const button = application.accessibility(`role:group[Back and forward] >> role:button >> nth=${index}`);

		return button?.disabled ? undefined : button?.name;
	});
}

const place = (application: App) => application.accessibility("role:navigation >> role:header")?.name;

/** Whether the next key goes to the composer. */
async function hasCaret(application: App): Promise<boolean> {
	await application.keyboard.press("k");
	const value = application.value("label:Prompt");
	await application.keyboard.press("backspace");

	return value === "k";
}

describe("the ways back and forward", () => {
	const ways: [string, (application: App, direction: "back" | "forward") => Promise<void>][] = [
		[
			"the buttons",
			(application, direction) =>
				application.press(`role:group[Back and forward] >> role:button >> nth=${direction === "back" ? 0 : 1}`),
		],
		["the keys", (application, direction) => application.keyboard.press(direction === "back" ? "mod+[" : "mod+]")],
		["the mouse", (application, direction) => application.press("label:Prompt", { button: direction })],
		[
			"the command center",
			async (application, direction) => {
				await application.keyboard.press("mod+k");
				await application.press(`role:option[${direction === "back" ? "Back" : "Forward"}]`);
			},
		],
	];

	for (const [way, step] of ways)
		test(`goes through the sessions with ${way}, and leaves the caret in the composer`, async () => {
			const application = await openAfter([MODEL, RUNNER]);
			expect(steps(application)).toEqual([`Back to ${MODEL}`, undefined]);

			await step(application, "back");
			expect([place(application), await hasCaret(application)]).toEqual([MODEL, true]);
			expect(steps(application)).toEqual([`Back to ${SHELL}`, `Forward to ${RUNNER}`]);

			await step(application, "back");
			expect([place(application), ...steps(application)]).toEqual([SHELL, undefined, `Forward to ${MODEL}`]);

			await step(application, "forward");
			await step(application, "forward");
			expect([place(application), ...steps(application)]).toEqual([RUNNER, `Back to ${MODEL}`, undefined]);
		});
});

test("has nowhere to go at first, and does nothing with the keys and the mouse then", async () => {
	const application = await openAfter([]);
	expect(steps(application)).toEqual([undefined, undefined]);

	await application.keyboard.press("mod+[");
	await application.press("label:Prompt", { button: "back" });
	await application.press("label:Prompt", { button: "forward" });
	expect([place(application), ...steps(application)]).toEqual([SHELL, undefined, undefined]);
});

test("keeps the keyboard on the button that it pressed, and on the other one at the end", async () => {
	const application = await openAfter([MODEL, RUNNER]);

	// Past the button that hides the sidebar.
	await application.press("label:Search sessions");
	await application.keyboard.press("shift+tab");
	await application.keyboard.press("shift+tab");

	for (const title of [MODEL, SHELL, MODEL, RUNNER, MODEL]) {
		await application.keyboard.press("enter");
		expect(place(application)).toBe(title);
	}
});

test("gives the caret to the composer when the keys dim the button that has the keyboard", async () => {
	const application = await openAfter([MODEL]);

	// Past the button that hides the sidebar.
	await application.press("label:Search sessions");
	for (const key of ["shift+tab", "shift+tab", "mod+["]) await application.keyboard.press(key);

	expect([place(application), ...steps(application)]).toEqual([SHELL, undefined, `Forward to ${MODEL}`]);
	expect(await hasCaret(application)).toBe(true);
});

test("counts neither the search, nor the sidebar, nor the folding of a group as a step", async () => {
	const application = await openAfter([MODEL]);

	await application.keyboard.press("mod+[");
	await application.press("text:Settled");
	await application.keyboard.press("mod+b");
	await application.keyboard.press("mod+b");
	await application.type("Search sessions", "host");
	expect(steps(application)).toEqual([undefined, `Forward to ${MODEL}`]);

	// The search hides that session, and going to it takes the search away as any opening does.
	await application.keyboard.press("mod+]");
	expect([place(application), application.value("Search sessions")]).toEqual([MODEL, ""]);
});

test("comes back to the place in the transcript where the person was", async () => {
	const application = await open("./transcripts.tsx", { ...WINDOW, height: 480 });
	const offset = () => application.layout("text:/^The room of the composer/")?.y;

	await application.press("text:Long run >> nth=0");
	await pressRun(application, 1);
	await application.press("label:Go to the last message");
	const end = offset();
	await application.scroll("id:transcript", -100);
	const left = offset();
	expect(left).not.toBe(end);

	await application.press("text:Scripts >> nth=0");
	await application.keyboard.press("mod+[");
	expect([place(application), offset()]).toEqual(["Long run", left]);
});

describe("new sessions", () => {
	test("goes back to a draft, whose title the button says", async () => {
		const application = await openAfter([]);

		await application.press("label:New session");
		await application.type("label:Prompt", "Fix the login");
		await application.press(`text:${MODEL}`);
		expect(steps(application)).toEqual(["Back to Fix the login", undefined]);

		await application.keyboard.press("mod+[");
		expect([place(application), application.value("label:Prompt")]).toEqual(["New session", "Fix the login"]);
		expect(steps(application)).toEqual([`Back to ${SHELL}`, `Forward to ${MODEL}`]);
	});

	test("goes back to an empty one, with its project", async () => {
		const application = await openAfter([RUNNER]);

		await application.press("label:New session");
		await application.press(`text:${MODEL}`);
		expect(application.count("id:draftRow")).toBe(0);
		expect(steps(application)).toEqual(["Back to New session", undefined]);

		await application.keyboard.press("mod+[");
		expect([place(application), application.count("id:draftRow")]).toEqual(["New session", 1]);
		expect(application.texts("id:panelHeader").join("")).toContain("Host");

		await application.keyboard.press("mod+[");
		expect([place(application), application.count("id:draftRow")]).toEqual([RUNNER, 0]);
	});

	test("becomes the session that its first message starts", async () => {
		const application = await openAfter([]);

		await application.press("label:New session");
		await application.type("label:Prompt", "Fix the login");
		await application.keyboard.press("enter");
		await application.clock?.runFor(2000);
		expect([place(application), ...steps(application)]).toEqual(["Fix the login", `Back to ${SHELL}`, undefined]);

		await application.press(`text:${MODEL}`);
		await application.keyboard.press("mod+[");
		expect([place(application), application.count("id:draftRow")]).toEqual(["Fix the login", 0]);
	});

	test("goes a step back with Escape, and forward to it again", async () => {
		const application = await openAfter([MODEL]);

		await application.press("label:New session");
		await application.keyboard.press("escape");
		expect([place(application), ...steps(application)]).toEqual([MODEL, `Back to ${SHELL}`, "Forward to New session"]);
	});

	test("passes over one that the person deleted, and comes to it again once they bring it back", async () => {
		const application = await openAfter([]);

		await application.press("label:New session");
		await application.type("label:Prompt", "Fix the login");
		await application.press(`text:${MODEL}`);
		await application.hover("id:draftRow");
		await application.press("label:Delete the draft");
		expect(steps(application)).toEqual([`Back to ${SHELL}`, undefined]);

		await application.press("label:Bring the draft back");
		expect(steps(application)).toEqual(["Back to Fix the login", undefined]);
	});
});

test("says the ways in Portuguese", async () => {
	const application = await openAfter([MODEL], { localeSettings: { languages: ["pt-BR"] } });

	expect(application.count(`label:Voltar para ${SHELL}`)).toBe(1);
	expect(application.count("label:Avançar")).toBe(1);
});
