import type { FolderOutcome, ProjectOutcome, RequestOutcome } from "jade-client";
import type { App } from "nsh/test";

import { expect, open, test } from "nsh/test";

/**
 * The agents and the projects of a real host: the one of `examples/scripted_host` in `jade-client`, in a state directory of
 * its own. `devenv tasks run application:host-test` sets both. The host stays from one test to the next, so their order
 * counts.
 */

const WINDOW = { platform: "macos", width: 800, height: 600 } as const;

/** A debug host takes some seconds to load its plugin and to bring the sessions to their states. */
const STARTED = { timeout: 30_000 };

const PROJECTS = ["Application", "Host", "Plugins", "Database", "Documentation"];

/** A folder that every computer has. The host only keeps its path. */
const FOLDER = "/usr";

async function openWindow(): Promise<App> {
	const application = await open("./window.tsx", WINDOW);
	await application.waitFor("text:Documentation, claude-code: settled", STARTED);

	return application;
}

function outcome(application: App): string | undefined {
	return application.texts().find((text) => text.startsWith("{"));
}

/** What the requests of the window take. */
type Values = { folder?: string; name?: string; project?: string };

/** Sends the request `name` of the window, and gives what came of it. */
async function ask(
	application: App,
	name: string,
	data: Values = {},
): Promise<ProjectOutcome | RequestOutcome | FolderOutcome> {
	await application.host.send(name, data);
	await application.waitUntil(() => outcome(application) !== undefined, STARTED);

	return JSON.parse(outcome(application) ?? "") as ProjectOutcome | RequestOutcome | FolderOutcome;
}

/** The names of the projects, in the order of the host. */
function projects(application: App): string[] {
	return application.texts().flatMap((text) => /^(\S+) \| \//.exec(text)?.[1] ?? []);
}

const DONE = { kind: "done" };

test("lists the agents with their models and modes, and what the ones that are not ready need", async () => {
	const application = await openWindow();
	const models = "small [low high] low | large []";

	// The host asks an agent what it offers once it is there, so that comes after it. In the second mode it never asks.
	await application.waitFor(`text:claude-code | ready | 1.0.0 | ${models} | modes ask everything!, ask`, STARTED);
	await application.waitFor(`text:pi | ready | 1.0.0 | ${models}`, STARTED);

	expect(application.shows("text:old | versionUnsupported | 0.1.0 | Update the agent to 1.0.0 or later.")).toBe(true);
	expect(application.shows("text:signed-out | signInRequired | 1.0.0 | Sign in with `scripted login`.")).toBe(true);
	expect(application.shows("text:missing | missing | Build it first.")).toBe(true);
}, 60_000);

test("adds a folder as a project once, and gives it another name", async () => {
	const application = await openWindow();
	expect(projects(application)).toEqual(PROJECTS);

	const added = await ask(application, "addProject", { folder: FOLDER });
	expect(added).toMatchObject({ kind: "done", project: { name: "usr", folder: FOLDER, folderExists: true } });
	await application.waitUntil(() => projects(application).length === PROJECTS.length + 1);

	// The same folder in other words is the project that is there.
	expect(await ask(application, "addProject", { folder: `${FOLDER}/bin/..`, name: "Another" })).toEqual(added);

	const project = "project" in added ? added.project.identifier : "";
	expect(await ask(application, "renameProject", { project, name: "System" })).toEqual(DONE);
	await application.waitUntil(() => projects(application).at(-1) === "System");
	expect(projects(application)).toEqual([...PROJECTS, "System"]);
});

test("says why it does not add or change a project", async () => {
	const application = await openWindow();
	const failed = (kind: string, details = {}) => ({ kind: "failed", failure: { kind, ...details } });

	expect(await ask(application, "addProject", { folder: "/nothing-here" })).toEqual(
		failed("folderNotFound", { folder: "/nothing-here" }),
	);

	expect(await ask(application, "renameProject", { project: "host", name: " " })).toEqual(failed("nameEmpty"));
	expect(await ask(application, "renameProject", { project: "nothing", name: "A" })).toEqual(failed("projectNotFound"));
	expect(await ask(application, "removeProject", { project: "nothing" })).toEqual(failed("projectNotFound"));
});

test("removes a project with its sessions", async () => {
	const application = await openWindow();

	expect(await ask(application, "removeProject", { project: "plugins" })).toEqual(DONE);
	await application.waitFor("text:/^Plugins, /", { state: "gone" });
	await application.waitUntil(() => !projects(application).includes("Plugins"));
});

test("says so when the system has no dialog that picks a folder", async () => {
	const application = await openWindow();

	// A test without a window has none. What the person picks is in the tests of `folder.rs`.
	expect(await ask(application, "pickFolder")).toMatchObject({ kind: "failed" });
});
