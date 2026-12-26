import { expect, open, test } from "nsh/test";

/** How long the host has for the start of its sessions. */
const STARTED = { timeout: 30_000 };

/** The line of a report ends with how long the work took. */
const REPORT = "role:button[/^Report from Letters, /]";

test("shows what the agents of sessions write to each other through a real host", async () => {
	const application = await open("./main.tsx", { platform: "macos", width: 1200, height: 780 });

	await application.waitFor("role:button[Words, Waiting for you]", STARTED);
	expect(application.shows("role:button[Lines, Working]")).toBe(true);
	await application.press("text:Have others count.");

	// The first one reported, got a message after that, and reported again.
	await application.waitUntil(() => application.count(REPORT) === 2, STARTED);
	await application.press(`${REPORT} >> nth=0`);

	// The host says how the turn ended as data, so its words for the agent do not show.
	expect(application.shows("text:/which you started/")).toBe(false);
	await application.press("role:button[Open the session]");

	await application.waitFor("role:button[Brief from Have others count.]");
	expect(application.shows("Count the letters of the first step.")).toBe(true);
	expect(application.shows("role:button[Message from Have others count.]")).toBe(true);
	expect(application.shows("Count them once more.")).toBe(true);
	expect(application.shows("text:/started you\\./")).toBe(false);

	// The way in the header goes back.
	await application.press("role:link[Have others count.]");
	await application.waitFor("id:restLine");
	await application.press("role:button[Stop all 2]");
	await application.waitFor("text:3 finished", STARTED);
	expect(application.count("id:restLine")).toBe(0);
});
