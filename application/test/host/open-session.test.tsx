import type { App } from "nsh/test";

import { expect, open, test } from "nsh/test";

/**
 * One session of a real host with its transcript: the host of `examples/scripted_host` in `jade-client`, in a state
 * directory of its own. `devenv tasks run application:host-test` sets both. The host stays from one test to the next, so
 * their order counts.
 */

// A test reads only what is in sight.
const WINDOW = { platform: "macos", width: 800, height: 1600 } as const;

/** A debug host takes some seconds to load its plugin and to bring the sessions to their states. */
const STARTED = { timeout: 30_000 };

const PROMPT = "Start with the first step.";

/** The texts of the window that start with `kind`, without it. */
function lines(application: App, kind: string): string[] {
	const start = `${kind} | `;

	return application.texts().flatMap((text) => (text.startsWith(start) ? text.slice(start.length) : []));
}

const SESSIONS = 5;

async function openWindow(): Promise<App> {
	const application = await open("./window.tsx", WINDOW);
	await application.waitUntil(() => application.count("id:session") >= SESSIONS, STARTED);

	return application;
}

/** Follows the newest session of `project`, and waits until it is there. */
async function follow(application: App, project: string) {
	await application.host.send("open", { project });
	await application.waitFor("text:/^opened \\| (ready|failed)/");
}

async function openSession(project: string): Promise<App> {
	const application = await openWindow();
	await follow(application, project);

	return application;
}

test("brings a session with its transcript, its turn and what its agent offers", async () => {
	const application = await openWindow();
	await application.waitFor("text:Documentation, claude-code: settled", STARTED);
	await follow(application, "plugins");

	expect(lines(application, "opened")).toEqual(["ready | idle | turnEnded"]);
	expect(lines(application, "entry")).toEqual([`user | ${PROMPT}`, "assistant | Done."]);
	expect(lines(application, "option")).toEqual(["model | small | 2"]);
	expect(lines(application, "waiting")).toEqual([]);

	// The first call says that the session loads, and the second one has all of it.
	expect(lines(application, "carried")).toEqual(["plugins | 0", "plugins | 2"]);
}, 60_000);

test("ends the first session when another opens", async () => {
	const application = await openSession("plugins");

	await application.host.send("open", { project: "database" });
	await application.waitFor("text:/^carried \\| database \\| 2/");

	const before = lines(application, "carried").length;
	await application.host.send("prompt", { project: "plugins", text: "Go on" });
	await application.waitFor("text:Plugins, pi: active");
	await application.host.send("prompt", { project: "database", text: "Go on" });
	await application.waitUntil(() => lines(application, "entry").length === 4);

	const after = lines(application, "carried").slice(before);
	expect(after.filter((text) => text.startsWith("plugins"))).toEqual([]);

	// What came meanwhile is there when it opens again.
	await application.host.send("open", { project: "plugins" });
	await application.waitUntil(() => lines(application, "entry").length === 4);
	expect(lines(application, "entry")).toContain("user | Go on");
});

test("brings an answer in pieces, each with its own text", async () => {
	const application = await openSession("application");

	expect(lines(application, "opened")).toEqual(["ready | waitingForAnswer"]);
	expect(lines(application, "waiting")).toEqual(["request | Run a command | Allow"]);

	const before = lines(application, "carried").length;
	await application.host.send("allow", { project: "application", request: "request", option: "allow" });
	await application.waitFor("text:opened | ready | idle | turnEnded");

	expect(lines(application, "entry")).toEqual([`user | ${PROMPT}`, "assistant | Thank you."]);
	expect(lines(application, "closed")).toEqual(["Run a command | answered | Jade | allow"]);
	expect(lines(application, "waiting")).toEqual([]);

	// Of the calls, one had the new entry and the others only the text that came after it.
	const carried = lines(application, "carried").slice(before);
	expect(carried.filter((text) => text === "application | 1")).toHaveLength(1);
	expect(carried.filter((text) => text.startsWith("application | 0 | "))).toEqual([
		"application | 0 |  you",
		"application | 0 | .",
	]);
});

test("says that another client answered, and which", async () => {
	const application = await openWindow();

	// The scripted host has a client with the name of a phone, which answers the sessions of this project.
	await application.host.send("create", { project: "documentation", agent: "claude-code" });
	await application.waitUntil(() => application.count("id:session") > SESSIONS);
	await application.host.send("open", { project: "documentation" });
	await application.host.send("prompt", { project: "documentation", text: "Go on" });
	await application.waitFor("text:waiting | request | Run a command | Allow");
	await application.waitFor("text:closed | Run a command | answered | Phone | allow");
	expect(lines(application, "waiting")).toEqual([]);
});

test("cancels what waits when the turn is cancelled", async () => {
	const application = await openSession("application");

	await application.host.send("prompt", { project: "application", text: "Go on" });
	await application.waitFor("text:opened | ready | waitingForAnswer");
	await application.host.send("cancel", { project: "application" });
	await application.waitFor("text:opened | ready | idle | cancelled");
	expect(lines(application, "closed")).toEqual(["Run a command | cancelled | nobody | nothing"]);
});

test("changes the model", async () => {
	const application = await openSession("application");

	await application.host.send("choose", { project: "application", option: "model", value: "large" });
	await application.waitFor("text:option | model | large | 2");
});

test("says so when the session is not there", async () => {
	const application = await openSession("nothing");

	expect(lines(application, "opened")).toEqual(["failed | sessionNotFound"]);
});

test("keeps the transcript while the host is away, and brings only what changed after it", async () => {
	const application = await openSession("host");
	const entries = [`user | ${PROMPT}`, "assistant | I am on it."];

	expect(lines(application, "opened")).toEqual(["ready | running"]);
	expect(lines(application, "entry")).toEqual(entries);

	// The scripted host goes once no session is active, and stays away until the window calls it.
	for (const project of ["application", "plugins", "database", "documentation"])
		await application.host.send("settle", { project });

	await application.waitFor("text:reconnecting", STARTED);
	expect(lines(application, "entry")).toEqual(entries);
	await application.host.send("callHost", {});

	await application.waitFor("text:opened | ready | idle | hostStopped", STARTED);
	expect(lines(application, "entry").slice(0, 2)).toEqual(entries);
	expect(lines(application, "carried").slice(2)).not.toContain("host | 2");
}, 60_000);
