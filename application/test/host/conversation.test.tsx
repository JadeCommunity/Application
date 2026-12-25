import type { App } from "nsh/test";

import { expect, open, test } from "nsh/test";

/**
 * The scenarios of a conversation in the application of a person, against the host of `examples/scripted_host` in
 * `jade-client`, a real one in a state directory of its own. `devenv tasks run application:host-test` sets both. The host
 * stays from one test to the next, as it does when a person closes the window, so their order counts.
 */

const WINDOW = { platform: "macos", width: 1200, height: 780 } as const;

/** A debug host takes some seconds to load its plugin and to bring the sessions to their states. */
const STARTED = { timeout: 30_000 };

const COMPOSER = "label:Prompt";

async function openApplication(): Promise<App> {
	const application = await open("./main.tsx", WINDOW);

	await application.waitFor("text:Settled", STARTED);

	return application;
}

/** Opens the session of a project, whose name its row shows. */
async function openSession(application: App, project: string) {
	await application.press(`text:${project} >> nth=0`);

	// The host titles a session after its first prompt, so the header has it too, and the conversation is there after it.
	await application.waitFor("id:transcript");
}

/** Starts a session in the project that is open in the list of the projects, or without one. */
async function start(application: App, project: string, text: string) {
	await application.keyboard.press("mod+n");
	await application.press("id:projectPicker");
	await application.press(`role:option[/^${project}, /]`);
	await application.type(COMPOSER, text);
	await application.keyboard.press("enter");
	await application.waitFor(`text:${text}`, STARTED);
}

/**
 * Gives an answer to the request that shows. Its card takes none at first (T-0191), and the clock of the application is the
 * real one here, so the press comes again until the card is gone.
 */
async function answer(application: App, name: string) {
	const button = `role:button[${name}]`;
	await application.waitFor(button);

	while (application.count(button) > 0) {
		await application.wait(1000);

		if (application.count(button) > 0) await application.press(button);
	}
}

test("says that the agent works, keeps a text during the turn, and stops the turn", async () => {
	const application = await openApplication();
	await openSession(application, "Host");

	await application.keyboard.press("mod+b");
	expect(application.shows("text:I am on it.")).toBe(true);
	expect(application.shows("text:Pi is working")).toBe(true);

	await application.type(COMPOSER, "And then?");
	await application.keyboard.press("enter");
	expect(application.value(COMPOSER)).toBe("And then?");
	expect(application.texts()).not.toContain("And then?");

	await application.press("label:Stop");
	await application.waitFor("text:Pi was stopped before it finished.");
	expect(application.shows("text:Pi is working")).toBe(false);
	expect([application.value(COMPOSER), application.enabled("label:Send")]).toEqual(["And then?", true]);
}, 60_000);

test("answers a permission request, and the agent goes on", async () => {
	const application = await openApplication();
	await openSession(application, "Application");

	await application.waitFor("role:button[Allow]");
	expect(application.shows("text:Run a command")).toBe(true);

	await answer(application, "Allow");
	await application.waitFor("text:Thank you.");
	expect(application.count("label:Send")).toBe(1);
});

test("starts a session without a project, sends its first message and answers a question", async () => {
	const application = await openApplication();

	await application.keyboard.press("mod+n");
	await application.press("id:modelPicker");
	await application.press("role:radio[Large] >> nth=1");
	await application.keyboard.press("escape");
	await start(application, "No project", "Which way?");

	// The message, and the title of the session in the list and in the header.
	await application.waitUntil(() => application.count("text:Which way?") === 3);
	expect(application.value(COMPOSER)).toBe("");
	expect(application.shows("text:No project")).toBe(true);

	await answer(application, "yes");
	await application.waitFor("text:Thank you.");
	await application.waitFor("label:Send");
}, 60_000);

test("says that another client answered, and which", async () => {
	const application = await openApplication();

	// The scripted host has a client with the name of a phone, which answers the sessions of this project.
	await start(application, "Documentation", "Go on");
	await application.waitFor("text:Answered in Phone");
	await application.waitFor("text:Thank you.");

	await application.press("label:Close");
	await application.waitFor("text:Answered in Phone", { state: "gone" });
}, 60_000);

test("starts a turn, and the window closes before it ends", async () => {
	const application = await openApplication();
	await openSession(application, "Application");

	await application.type(COMPOSER, "Once more");
	await application.keyboard.press("enter");
	await application.waitFor("role:button[Allow]");
});

test("finds that turn again in the next window, and answers what it waits for", async () => {
	const application = await openApplication();
	await openSession(application, "Application");
	expect(application.count("text:Once more")).toBe(1);

	await answer(application, "Allow");
	await application.waitUntil(() => application.count("text:Thank you.") === 2);
});

test("changes the model of a session", async () => {
	const application = await openApplication();
	await openSession(application, "Plugins");

	await application.waitFor("id:modelPicker");
	await application.press("id:modelPicker");
	await application.press("role:radio[large]");
	await application.waitFor("label:Model and effort: large");
}, 60_000);

test("settles a session once its turn ends, and brings it back without a prompt", async () => {
	const application = await openApplication();
	await openSession(application, "Application");

	const run = async (command: string) => {
		await application.keyboard.press("mod+k");
		await application.press(`role:option[${command}]`);
	};

	await application.type(COMPOSER, "The last one");
	await application.keyboard.press("enter");
	await application.waitFor("role:button[Allow]");
	await run("Settle the session when the agent is done");
	await application.waitFor("id:settlingMark");

	await answer(application, "Allow");
	await application.waitFor("label:Send");
	await application.waitUntil(() => application.texts().includes("2"));
	expect(application.count("id:settlingMark")).toBe(0);

	await run("Bring the session back");
	await application.waitUntil(() => application.texts().includes("1"));
	expect(application.count("text:The last one")).toBe(1);
}, 60_000);
