// oxlint-disable-next-line import/no-unassigned-import -- It stops the test before an application claims a host.
import "./own-state";

import type { App } from "nsh/test";

import { expect, open, test } from "nsh/test";

/**
 * What the person did not send, on the disk that `jade-client` writes, against the host of `examples/scripted_host`.
 * `devenv tasks run application:host-test` gives it a state directory of its own, where the drafts are too, because a test
 * has no data directory.
 */

const WINDOW = { platform: "macos", width: 1200, height: 780 } as const;

/** A debug host takes some seconds to load its plugin and to bring the sessions to their states. */
const STARTED = { timeout: 30_000 };

const PROMPT = "label:Prompt";
const ROW = "id:draftRow";

/** The row of the session, beside that of the draft in the same project. */
const DATABASE = "label:/^Start .*Database/";

const PICTURE = new URL("../sessions/pixel.png", import.meta.url).href;

/** NSH ends only this entry with its last window, as `nsh.json` says. */
async function openApplication(): Promise<App> {
	const application = await open("../../src/main.tsx", WINDOW);

	// The scripted host makes its sessions one after the other, and the settled one last. A press on a row that goes to
	// another group meanwhile opens nothing.
	await application.waitFor("text:Settled", STARTED);

	return application;
}

/** The application ends once the disk has the drafts. */
async function close(application: App) {
	await application.window("main").pressClose();
	await application.waitUntil(() => application.quit());
}

// An application holds the host until its test ends, so each start is a test of its own, and their order counts.

test("ends once the disk has what the person wrote last", async () => {
	const application = await openApplication();

	await application.press(DATABASE);
	await application.type(PROMPT, "For the database");
	await application.keyboard.press("mod+n");
	await application.paste(PROMPT, { text: "Fix the login" });
	await application.paste(PROMPT, { uris: [PICTURE] });
	await application.waitFor("id:draftImage");

	// At once, before the moment in which a change waits for others.
	await application.type(PROMPT, " today");
	await close(application);
}, 60_000);

test("has the drafts and their images again, and forgets one that the person deletes", async () => {
	const application = await openApplication();

	await application.press(ROW);
	expect([application.value(PROMPT), application.count("id:draftImage")]).toEqual(["Fix the login today", 1]);

	await application.press(DATABASE);
	expect(application.value(PROMPT)).toBe("For the database");

	await application.hover(ROW);
	await application.press("label:Delete the draft");
	await close(application);
}, 60_000);

test("starts without the deleted draft, and with the text of the session", async () => {
	const application = await openApplication();

	expect(application.count(ROW)).toBe(0);
	await application.press(DATABASE);
	expect(application.value(PROMPT)).toBe("For the database");
}, 60_000);
