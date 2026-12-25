import { expect, open, test } from "nsh/test";

/**
 * The application as a person starts it, against the host of `examples/scripted_host` in `jade-client`, a real one in a
 * state directory of its own. `devenv tasks run application:host-test` sets both.
 */

const WINDOW = { platform: "macos", width: 1200, height: 780 } as const;

/** A debug host takes some seconds to load its plugin and to bring the sessions to their states. */
const STARTED = { timeout: 30_000 };

const PROJECTS = ["Application", "Host", "Plugins", "Database", "Documentation"];

test("starts a host, lists its sessions, and shows them again after the host was away", async () => {
	const application = await open("./main.tsx", WINDOW);

	// The settled session is in its folded group.
	const inSight = PROJECTS.slice(0, 4);
	await application.waitUntil(() => inSight.every((project) => application.shows(`text:${project}`)), STARTED);
	await application.waitFor("role:header[Waiting for you]", STARTED);
	await application.waitFor("text:Settled", STARTED);

	for (const group of ["Waiting for you", "Active", "Working"])
		expect(application.shows(`role:header[${group}]`)).toBe(true);

	await application.type("label:Prompt", "Half a sentence");

	// The scripted host goes once no session is active, and stays away until a draft on the disk calls it.
	for (const project of ["Plugins", "Database"]) {
		await application.press(`text:${project}`);
		await application.keyboard.press("mod+k");
		await application.press("role:option[Settle the session]");
	}

	await application.waitFor("text:Reconnecting to the host…", STARTED);
	expect(application.shows("text:Application")).toBe(true);
	await application.type("label:Prompt", "Come back");

	await application.waitFor("text:Reconnecting to the host…", { ...STARTED, state: "gone" });

	// The agents ended with the host, so nothing works or waits any more.
	await application.waitFor("role:header[Working]", { state: "gone" });
	expect(application.shows("role:header[Waiting for you]")).toBe(false);
	expect(application.shows("role:header[Active]")).toBe(true);

	// The session that is open is the last one that was settled.
	await application.keyboard.press("mod+k");
	await application.press("role:option[Bring the session back]");
	await application.keyboard.press("mod+k");
	await application.waitFor("role:option[Settle the session]");
}, 90_000);
