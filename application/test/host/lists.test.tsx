import type { FailedPluginsOutcome, ProjectOutcome, RequestOutcome, SettingValue } from "jade-client";
import type { App } from "nsh/test";

import { expect, open, test } from "nsh/test";

/**
 * The agents and the projects of a real host: the one of `examples/scripted_host` in `jade-client`, in a state directory of
 * its own. `devenv tasks run application:host-test` sets both. The host stays from one test to the next, so their order
 * counts.
 */

// A test reads only what is in sight.
const WINDOW = { platform: "macos", width: 800, height: 1600 } as const;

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
type Values = {
	folder?: string;
	name?: string;
	project?: string;
	icon?: string;
	color?: string;
	plugin?: string;
	key?: string;
	value?: SettingValue;
};

/** Sends the request `name` of the window, and gives what came of it. */
async function ask(
	application: App,
	name: string,
	data: Values = {},
): Promise<FailedPluginsOutcome | ProjectOutcome | RequestOutcome> {
	await application.host.send(name, data);
	await application.waitUntil(() => outcome(application) !== undefined, STARTED);

	return JSON.parse(outcome(application) ?? "") as Awaited<ReturnType<typeof ask>>;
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
	await application.waitFor(`text:claude-code | installed | 1.0.0 | ${models} | modes ask everything!, ask`, STARTED);
	await application.waitFor(`text:pi | installed | 1.0.0 | ${models}`, STARTED);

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

test("keeps the icon and the color that a person chose for a project, each by itself", async () => {
	const application = await openWindow();
	const mark = () =>
		application
			.texts()
			.find((text) => text.startsWith("Host | "))
			?.split(" | ")
			.slice(2);

	expect(mark()).toEqual([]);

	expect(await ask(application, "chooseProjectIcon", { project: "host", icon: "square-pen" })).toEqual(DONE);
	expect(await ask(application, "chooseProjectColor", { project: "host", color: "violet" })).toEqual(DONE);
	await application.waitUntil(() => mark()?.length === 2);
	expect(mark()).toEqual(["square-pen", "violet"]);

	expect(await ask(application, "chooseProjectIcon", { project: "host" })).toEqual(DONE);
	await application.waitUntil(() => mark()?.length === 1);
	expect(mark()).toEqual(["violet"]);

	expect(await ask(application, "chooseProjectColor", { project: "host" })).toEqual(DONE);
	await application.waitUntil(() => mark()?.length === 0);
});

test("says why it does not add or change a project", async () => {
	const application = await openWindow();
	const failed = (reason: string, details = {}) => ({ kind: "failed", failure: { reason, ...details } });

	expect(await ask(application, "addProject", { folder: "/nothing-here" })).toEqual(
		failed("folderNotFound", { folder: "/nothing-here" }),
	);

	expect(await ask(application, "renameProject", { project: "host", name: " " })).toEqual(failed("nameEmpty"));
	expect(await ask(application, "renameProject", { project: "nothing", name: "A" })).toMatchObject(
		failed("projectNotFound"),
	);

	expect(await ask(application, "chooseProjectIcon", { project: "host", icon: "Square Pen" })).toEqual(
		failed("markNameInvalid"),
	);

	expect(await ask(application, "removeProject", { project: "nothing" })).toMatchObject(failed("projectNotFound"));
});

test("removes a project with its sessions", async () => {
	const application = await openWindow();

	expect(await ask(application, "removeProject", { project: "plugins" })).toEqual(DONE);
	await application.waitFor("text:/^Plugins, /", { state: "gone" });
	await application.waitUntil(() => !projects(application).includes("Plugins"));
});

/** The settings of a plugin, each as its key, its kind, its value, where that comes from and what is wrong with it. */
function settings(application: App, plugin: string): string[] {
	return application.texts().flatMap((text) => (text.startsWith(`${plugin}.`) ? [text.slice(plugin.length + 1)] : []));
}

test("lists the plugins with their settings, and says which one did not load", async () => {
	const application = await openWindow();
	await application.waitFor("text:plugin | single | 0.2.0 | false", STARTED);

	expect(settings(application, "scripted")).toEqual([
		'greeting | text | "Hello from the file" | file',
		'tone | text | "calm" | default',
		"limit | integer | 20 | file | 300 is above the maximum 100",
		"speed | number | 0.5 | default",
		"verbose | boolean | false | default",
	]);

	expect(settings(application, "single")).toEqual([
		'program | text | "no-single-agent" | default',
		"arguments | arguments | [] | default",
		"environment | variables | {} | default",
	]);

	// Its manifest has no name, so the host says where it is.
	const failed = await ask(application, "failedPlugins");
	expect("plugins" in failed && failed.plugins.map(({ plugin }) => plugin.split("/").at(-1))).toEqual(["broken"]);
});

test("changes a setting of each kind, and takes each back to its default", async () => {
	const application = await openWindow();
	await application.waitFor("text:plugin | single | 0.2.0 | false", STARTED);

	const changes: [string, string, SettingValue, string, string][] = [
		["scripted", "tone", { type: "text", value: "loud" }, 'text | "loud"', 'text | "calm"'],
		["scripted", "speed", { type: "number", value: 0.75 }, "number | 0.75", "number | 0.5"],
		["scripted", "verbose", { type: "boolean", value: true }, "boolean | true", "boolean | false"],
		[
			"single",
			"program",
			{ type: "text", value: "/usr/bin/true" },
			'text | "/usr/bin/true"',
			'text | "no-single-agent"',
		],
		[
			"single",
			"arguments",
			{ type: "arguments", value: ["--a", "b c"] },
			'arguments | ["--a","b c"]',
			"arguments | []",
		],
		[
			"single",
			"environment",
			{ type: "variables", value: { REGION: "south" } },
			'variables | {"REGION":"south"}',
			"variables | {}",
		],
	];

	for (const [plugin, key, value, changed, fallback] of changes) {
		expect(await ask(application, "changeSetting", { plugin, key, value })).toEqual(DONE);
		await application.waitUntil(() => settings(application, plugin).includes(`${key} | ${changed} | profile`));

		expect(await ask(application, "changeSetting", { plugin, key })).toEqual(DONE);
		await application.waitUntil(() => settings(application, plugin).includes(`${key} | ${fallback} | default`));
	}
});

test("says why it does not change a setting", async () => {
	const application = await openWindow();
	const change = (plugin: string, key: string, value: SettingValue) =>
		ask(application, "changeSetting", { plugin, key, value });

	const failed = (reason: string, details = {}) => ({ kind: "failed", failure: { reason, ...details } });
	const loud: SettingValue = { type: "text", value: "loud" };

	expect(await change("nothing", "tone", loud)).toMatchObject(failed("pluginNotFound"));
	expect(await change("scripted", "nothing", loud)).toMatchObject(failed("settingNotFound"));
	expect(await change("scripted", "greeting", loud)).toMatchObject(failed("settingSetInFile"));
	expect(await change("single", "program", { type: "text", value: " " })).toMatchObject(
		failed("settingValueInvalid", { problem: "the program cannot be empty" }),
	);
});
