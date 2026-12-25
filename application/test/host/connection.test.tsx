import type { App } from "nsh/test";

import { Host } from "jade-client";
import { expect, open, test } from "nsh/test";

/**
 * These tests run against the host of `examples/scripted_host` in `jade-client`, a real one in a state directory of its
 * own. `devenv tasks run application:host-test` sets both. The host stays from one test to the next, as it does when a
 * person quits the application, so their order counts.
 */

const WINDOW = { platform: "macos", width: 800, height: 600 } as const;

/** A debug host takes some seconds to load its plugin and to bring the sessions to their states. */
const STARTED = { timeout: 30_000 };

const SESSIONS = [
	"Application, claude-code: waits",
	"Host, pi: working",
	"Plugins, pi: active",
	"Database, claude-code: active",
	"Documentation, claude-code: settled",
];

function sessions(application: App): string[] {
	return application.texts().filter((text) => text.includes(": "));
}

async function openWindow(): Promise<App> {
	const application = await open("./window.tsx", WINDOW);

	// The names of the projects come in a list of their own, which can be the later one.
	const isThere = () => application.count("id:project") === SESSIONS.length;
	await application.waitUntil(() => isThere() && sessions(application).length === SESSIONS.length, STARTED);

	return application;
}

test("starts a host when none runs, and shows its sessions", async () => {
	const application = await open("./window.tsx", WINDOW);
	expect(application.shows("text:connecting")).toBe(true);
	await application.waitUntil(() => SESSIONS.every((session) => application.shows(`text:${session}`)), STARTED);

	expect(application.shows("text:connected")).toBe(true);
	expect(sessions(application)).toEqual(SESSIONS);
}, 60_000);

test("gives the host to one engine, and refuses another", async () => {
	const application = await openWindow();

	// The test runs in an engine of its own, as the client side of a plugin does.
	await expect(Host.claim()).rejects.toThrow("another engine");
	expect(sessions(application)).toEqual(SESSIONS);
});

test("gets one session when one session changes", async () => {
	const application = await openWindow();

	await application.press("label:Settle plugins");
	await application.waitFor("text:Plugins, pi: settled");

	expect(sessions(application)).toEqual(SESSIONS.with(2, "Plugins, pi: settled"));

	// The list was empty, then it had the five sessions, and after that only the one that changed.
	expect(application.shows("text:0 5 1")).toBe(true);
});

test("says that the host is away, and shows the sessions again when it is back", async () => {
	const application = await openWindow();

	// The scripted host goes once no session is active, and stays away until the window calls it.
	await application.press("label:Settle database");
	await application.waitFor("text:reconnecting", STARTED);
	expect(sessions(application)).toHaveLength(SESSIONS.length);
	expect(application.shows("text:/logs\\/host\\.log$/")).toBe(true);

	await application.host.send("callHost", {});
	await application.waitFor("text:connected", STARTED);

	// The agents ended with the host, so nothing works or waits any more.
	await application.waitFor("text:Host, pi: active");
	expect(sessions(application)).toEqual([
		"Application, claude-code: active",
		"Host, pi: active",
		"Plugins, pi: settled",
		"Database, claude-code: settled",
		"Documentation, claude-code: settled",
	]);
}, 60_000);
