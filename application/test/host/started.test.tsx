import { expect, open, test } from "nsh/test";

/** How long the host has for the start of its sessions. */
const STARTED = { timeout: 30_000 };

/** The line of a report ends with how long the work took. */
const REPORT = "role:button[/^Report from Letters, /]";

const ALLOW = "id:startedPanel >> role:button[Allow]";

/** A request takes answers after this time in its place. */
const REST = 1000;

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
});

test("answers a session from the panel of the one that started it, and stops the rest", async () => {
	const application = await open("./main.tsx", { platform: "macos", width: 1200, height: 780 });

	await application.waitFor("role:button[Words, Waiting for you]", STARTED);
	await application.press("text:Have others count.");
	await application.keyboard.press("mod+alt+b");

	await application.waitFor(ALLOW, STARTED);
	expect(application.shows("id:startedPanel >> text:Run a command")).toBe(true);
	await application.wait(REST);
	await application.press(ALLOW);
	await application.waitFor(ALLOW, { state: "gone", ...STARTED });

	// Its report comes back like that of any other.
	await application.waitFor("role:button[/^Report from Words, /]", STARTED);
	await application.press("role:button[Stop the other one]");
	await application.waitFor("id:startedRow", { state: "gone", ...STARTED });

	// The one that worked was stopped, which only the host knows.
	await application.waitFor("id:startedPanel >> role:button[/^Lines, Pi was stopped before it finished./]", STARTED);
	expect(application.count("id:restLine")).toBe(0);
});

test("deletes the session that started the others, and all of them go", async () => {
	const application = await open("./main.tsx", { platform: "macos", width: 1200, height: 780 });

	application.onDialog(() => "Delete");
	await application.waitFor("text:Have others count.", STARTED);
	await application.press("text:Have others count.");
	await application.waitFor(REPORT, STARTED);

	await application.keyboard.press("mod+k");
	await application.press("role:option[Delete the session…]");
	await application.waitFor("text:Have others count.", { state: "gone", ...STARTED });

	expect(application.dialogs().map(({ message }) => message?.split("\n")[0])).toEqual([
		"Its conversation is deleted for good. The 3 sessions under it go too.",
	]);

	expect(application.shows("id:composer")).toBe(true);
	expect(application.shows("text:/was deleted/")).toBe(false);
});
