import type { App } from "nsh/test";

import { describe, expect, open, test } from "nsh/test";

const WINDOW = { platform: "macos", width: 1200, height: 780, clock: {} } as const;

/** Each list that stands still during a press: a row to press, and what a turn that ends meanwhile changes in the list. */
const LISTS = [
	{
		list: "the sessions",
		session: "One message",
		row: "text:No message >> nth=0",
		turn: "none",
		// Its row goes from the working sessions to the active ones, over those that were there.
		hasChanged: (application: App) =>
			(application.layout("text:No message >> nth=0")?.y ?? 0) <
			(application.layout("text:Stopped by the person >> nth=0")?.y ?? 0),
	},
	{
		list: "the queue",
		session: "Twenty messages",
		row: "id:queuedPrompt >> text:/^2[.] /",
		turn: "many",
		hasChanged: (application: App) => application.count("id:queuedPrompt") === 19,
	},
];

for (const { list, session, row, turn, hasChanged } of LISTS)
	describe(`a press on ${list} that nobody ends`, () => {
		/** The application with the button down on a row, and a turn that ended since. The clock stands still. */
		async function hold(): Promise<App> {
			const application = await open("./sessions/queues.tsx", WINDOW);

			await application.press(`text:${session} >> nth=0`);
			await application.wait(600);
			application.clock?.pause();
			if (application.count("id:queueToggle") > 0) await application.press("id:queueToggle");

			await application.dragAndHold(row, { x: 0, y: 0 });
			await application.host.send("endTurn", turn);
			expect(hasChanged(application)).toBe(false);

			return application;
		}

		test("holds the list for two seconds at most", async () => {
			const application = await hold();

			await application.clock?.runFor(1700);
			expect(hasChanged(application)).toBe(false);

			await application.clock?.runFor(300);
			expect(hasChanged(application)).toBe(true);
		});

		test("holds it no longer than the window has the focus", async () => {
			const application = await hold();

			// The settings are a window of their own.
			await application.keyboard.press("mod+,");
			expect(hasChanged(application)).toBe(true);
		});

		test("holds it again with the next press", async () => {
			const application = await hold();

			await application.clock?.runFor(2000);
			await application.drop();
			await application.clock?.runFor(100);
			await application.dragAndHold("text:Three messages >> nth=0", { x: 0, y: 0 });
			await application.host.send("ask", "three");
			expect(application.count("label:/^Three messages, Working/")).toBe(1);

			await application.drop();
			await application.clock?.runFor(100);
			expect(application.count("label:/^Three messages, Waiting for you/")).toBe(1);
		});
	});

test("follows the queue while the pointer still holds a row whose move Escape ended", async () => {
	const application = await open("./sessions/queues.tsx", WINDOW);

	await application.press("text:Three messages >> nth=0");
	await application.wait(600);
	await application.press("id:queueToggle");
	await application.dragAndHold("text:Run the tests of the host too.", { x: 0, y: 70 });
	await application.keyboard.press("escape");
	await application.wait(600);
	await application.host.send("leave", { session: "three", message: "second" });
	expect(application.count("id:queuedPrompt")).toBe(2);
});
