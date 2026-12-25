import type { AccessibilityNode, App } from "nsh/test";

import { chevronDownIcon } from "@jade/icons";
import { expect, open, test } from "nsh/test";

const WINDOW = { platform: "macos", width: 1200, height: 780 } as const;

const PROJECT = "id:projectPicker";
const MODEL = "id:modelPicker";
const MODE = "id:modePicker";

function readable(node: AccessibilityNode | null): AccessibilityNode[] {
	return node === null ? [] : [node, ...node.children.flatMap(readable)];
}

function names(application: App, role: string): string[] {
	return readable(application.accessibility()).flatMap((view) => (view.role === role ? [view.name] : []));
}

/** What a control under the composer says to screen readers. */
function label(application: App, about: string): string | undefined {
	return names(application, "button").find((name) => name.startsWith(`${about}: `));
}

async function type(application: App, text: string) {
	for (const key of text) await application.keyboard.press(key === " " ? "space" : key);
}

async function openNewSession(entry = "./controls.tsx"): Promise<App> {
	const application = await open(entry, WINDOW);

	await application.keyboard.press("mod+n");

	return application;
}

/**
 * Opens the list of the projects with the keyboard: Tab stops at the button that adds images, and passes the one that
 * sends, which is off without a text.
 */
async function openProjects(application: App) {
	await application.press("label:Prompt");
	await application.keyboard.press("tab");
	await application.keyboard.press("tab");
	await application.keyboard.press("space");
	await application.waitFor("label:Search projects");
}

test("searches the projects, picks one and gives the caret to the composer, with the keyboard alone", async () => {
	const application = await openNewSession();
	expect(label(application, "Project")).toBe("Project: Application");

	await openProjects(application);
	expect(names(application, "option")).toEqual([
		"Application, /Users/person/Developer/Application",
		"Host, /Users/person/Developer/Host",
		"Plugins, /Users/person/Developer/Plugins",
		"Documentation, /Users/person/Developer/Documentation",
		"Prototype, It is no longer in its place.",
		"No project, Runs in a temporary folder.",
		"New project",
	]);

	await type(application, "plug");
	expect(names(application, "option")).toEqual(["Plugins, /Users/person/Developer/Plugins", "New project"]);

	await application.keyboard.press("enter");
	expect([label(application, "Project"), names(application, "option")]).toEqual(["Project: Plugins", []]);

	await type(application, "go");
	expect(application.value("Prompt")).toBe("go");

	await application.keyboard.press("enter");
	expect(names(application, "button")).toContain("go, Working. Plugins, Claude Code on MacBook Pro");
});

test("marks one row of a list, whether the pointer or the keys moved there", async () => {
	const application = await openNewSession();
	const marked = () =>
		names(application, "menuitemradio").filter(
			(mode) => application.viewStyle(`role:menuitemradio[${mode}]`)?.backgroundColor,
		);

	await application.press(MODE);
	await application.hover("text:Plan");
	expect(marked()).toEqual(["Plan"]);

	await application.keyboard.press("up");
	expect(marked()).toEqual(["Accept edits"]);
});

test("leaves the room of the chevrons to the names in the smallest window", async () => {
	const application = await openNewSession();
	const chevrons = () => application.texts().filter((text) => text === chevronDownIcon).length;
	expect(chevrons()).toBe(3);

	await application.setViewport(720, 480);
	expect(chevrons()).toBe(0);
	expect([PROJECT, MODEL, MODE].map((button) => application.count(button))).toEqual([1, 1, 1]);
});

test("takes the project away from a new session, and never offers one that is gone", async () => {
	const application = await openNewSession();

	await application.press(PROJECT);
	expect(application.enabled("role:option[Prototype, It is no longer in its place.]")).toBe(false);

	await application.press("text:No project");
	expect(label(application, "Project")).toBe("Project: No project");

	// The press gave the caret back.
	await type(application, "go");
	await application.keyboard.press("enter");
	expect(names(application, "button")).toContain("go, Working. No project, Claude Code on MacBook Pro");

	// A session that started keeps its project, so the composer says nothing of it.
	expect([application.count(PROJECT), application.count("label:Project: No project")]).toEqual([0, 0]);
});

test("says what a search without a result means, and adds a project that the new session takes", async () => {
	const application = await openNewSession();

	await openProjects(application);
	await type(application, "zz");
	expect(application.shows("No project matches “zz”.")).toBe(true);
	expect(names(application, "option")).toEqual(["New project"]);

	// Escape empties the search before it closes the list.
	await application.keyboard.press("escape");
	expect(names(application, "option")).toHaveLength(7);
	await application.keyboard.press("escape");
	expect(names(application, "option")).toEqual([]);

	await application.press(PROJECT);
	await application.press("text:New project");
	expect(label(application, "Project")).toBe("Project: Notes");

	await application.press(PROJECT);
	expect(names(application, "option")).toContain("Notes, /Users/person/Documents/Notes");
});

for (const { locale, prompt, label: about, search, texts } of [
	{
		locale: "en-US",
		prompt: "Prompt",
		label: "Project: No project",
		search: "Search projects",
		texts: ["No projects yet.", "No project", "Runs in a temporary folder.", "New project"],
	},
	{
		locale: "pt-BR",
		prompt: "Prompt",
		label: "Projeto: Sem projeto",
		search: "Buscar projetos",
		texts: ["Nenhum projeto ainda.", "Sem projeto", "Roda em uma pasta temporária.", "Novo projeto"],
	},
])
	test(`says that there are no projects yet, and sends all the same, in ${locale}`, async () => {
		const application = await open("../without-sessions.tsx", { ...WINDOW, locale });

		await application.press(`label:${about}`);
		await application.waitFor(`label:${search}`);
		for (const text of texts) expect([text, application.shows(`text:${text}`)]).toEqual([text, true]);

		await application.keyboard.press("escape");
		await application.type(prompt, "go");
		await application.keyboard.press("enter");
		expect([application.value(prompt), application.count("text:go")]).toEqual(["", 3]);
	});

test("tells that a project was not added, until the person closes that", async () => {
	const application = await openNewSession();

	await application.host.send("failing", { reason: "hostAway" });
	await application.press(PROJECT);
	await application.press("text:New project");
	expect(
		application.shows("Jade could not add the project. The host is away. Try again once Jade is connected to it."),
	).toBe(true);

	expect(label(application, "Project")).toBe("Project: Application");

	await application.press("label:Close");
	await type(application, "a");
	expect([application.shows("text:/^Jade could not/"), application.value("Prompt")]).toEqual([false, "a"]);
});

test("picks a model with its agent and its effort in one panel, and starts the next session with them", async () => {
	const application = await openNewSession();
	expect(label(application, "Model and effort")).toBe("Model and effort: Opus 5.5, High");

	await application.press(MODEL);
	expect(names(application, "radio")).toEqual([
		"Opus 5.5",
		"Sonnet 5.5",
		"Haiku 5.5",
		"GPT-5.5",
		"Gemini 3.5 Pro",
		"GPT-5.5 Codex",
		"Low",
		"Medium",
		"High",
		"Max",
	]);

	// An agent that needs the person says what for, and cannot be picked.
	expect(application.shows("Run codex login in a terminal to sign in.")).toBe(true);
	expect(application.enabled("role:radio[GPT-5.5 Codex]")).toBe(false);

	await application.press("role:radio[Haiku 5.5]");
	expect(application.shows("This model has no levels of effort.")).toBe(true);

	// The panel is still there for the effort. Pi has no modes, so their control goes.
	await application.press("role:radio[GPT-5.5]");
	await application.press("role:radio[Low]");
	expect(label(application, "Model and effort")).toBe("Model and effort: GPT-5.5, Low");
	expect(application.count(MODE)).toBe(0);

	await application.keyboard.press("escape");
	await application.type("Prompt", "go");
	await application.keyboard.press("enter");
	expect(names(application, "button")).toContain("go, Working. Application, Pi on MacBook Pro");
	expect(label(application, "Model and effort")).toBe("Model and effort: GPT-5.5, Low");

	await application.keyboard.press("mod+n");
	expect(label(application, "Model and effort")).toBe("Model and effort: GPT-5.5, Low");
});

test("starts on the model used last after the application was closed, and on another one when that is gone", async () => {
	const application = await openNewSession();

	await application.press(MODEL);
	await application.press("role:radio[Gemini 3.5 Pro]");
	await application.press("role:radio[High]");
	await application.keyboard.press("escape");
	await application.type("Prompt", "go");
	await application.keyboard.press("enter");

	const reopen = async (storage: Record<string, string>) => {
		const next = await open("./controls.tsx", { ...WINDOW, storage });
		await next.keyboard.press("mod+n");

		return label(next, "Model and effort");
	};

	const storage = application.storage();
	expect(await reopen(storage)).toBe("Model and effort: Gemini 3.5 Pro, High");

	const gone = storage["preferences/Default"].replace("google/gemini-3.5-pro", "google/gemini-1");
	expect(await reopen({ "preferences/Default": gone })).toBe("Model and effort: GPT-5.5, High");

	// Whatever else is there does no harm.
	for (const lastModel of [5, null, "pi", { agent: "pi", model: 5 }, { agent: 5 }])
		expect(await reopen({ "preferences/Default": JSON.stringify({ lastModel }) })).toMatch(/^Model and effort: ./);
});

test("changes the model and the mode of a session that started, among those of its agent", async () => {
	const application = await open("./controls.tsx", WINDOW);

	await application.press("Update the threat model");
	await application.press(MODEL);
	expect(names(application, "radio").slice(0, 3)).toEqual(["Opus 5.5", "Sonnet 5.5", "Haiku 5.5"]);
	expect(application.shows("role:radio[GPT-5.5]")).toBe(false);

	await application.press("role:radio[Sonnet 5.5]");
	await application.press("role:radio[Max]");
	expect(label(application, "Model and effort")).toBe("Model and effort: Sonnet 5.5, Max");
	await application.keyboard.press("escape");

	await application.press(MODE);
	await application.press("role:menuitemradio[Plan]");
	expect(label(application, "Permission mode")).toBe("Permission mode: Plan");
	await type(application, "a");
	expect(application.value("Prompt")).toBe("a");

	await application.host.send("failing", { reason: "hostAway" });
	await application.press(MODE);
	await application.press("role:menuitemradio[Ask]");
	expect(application.shows("text:/^Jade could not change the permission mode of the session./")).toBe(true);
	expect(label(application, "Permission mode")).toBe("Permission mode: Plan");

	// The message goes with the next try.
	await application.host.send("failing", false);
	await application.press(MODE);
	await application.press("role:menuitemradio[Ask]");
	expect(application.shows("text:/^Jade could not/")).toBe(false);
	expect(label(application, "Permission mode")).toBe("Permission mode: Ask");
});

test("marks a mode in which the agent never asks, in the list, on the button and for screen readers", async () => {
	const application = await openNewSession();
	const mark = "text:The agent never asks you.";

	expect(label(application, "Permission mode")).toBe("Permission mode: Ask");
	await application.press(MODE);
	expect(application.count(mark)).toBe(1);

	const item = readable(application.accessibility()).find(({ name }) => name === "Bypass permissions");
	expect(item?.description).toBe("Edits files and runs commands without asking. The agent never asks you.");

	await application.press("role:menuitemradio[Bypass permissions]");
	expect(label(application, "Permission mode")).toBe("Permission mode: Bypass permissions. The agent never asks you.");

	// The session runs in it, and the next one does not.
	await type(application, "go");
	await application.keyboard.press("enter");
	expect(label(application, "Permission mode")).toMatch(/^Permission mode: Bypass/);
	await application.keyboard.press("mod+n");
	expect(label(application, "Permission mode")).toBe("Permission mode: Ask");
});

test("says why an agent cannot start, and has the host look again after the person did something about it", async () => {
	const application = await openNewSession();
	const look = "role:button[Look for agents again]";

	await application.press(MODEL);
	expect(application.shows("text:Needs you to sign in")).toBe(true);
	expect(application.enabled("role:radio[GPT-5.5 Codex]")).toBe(false);

	await application.host.send("failing", { reason: "hostAway" });
	await application.press(look);
	expect(application.shows("text:/^Jade could not look for the agents\\. The host is away/")).toBe(true);

	await application.host.send("failing", false);
	await application.host.send("hold", true);
	await application.press(look);
	expect(application.count("role:button[Looking…]")).toBe(1);

	await application.host.send("hold", false);
	await application.waitUntil(() => application.enabled("role:radio[GPT-5.5 Codex]"));

	// Every agent can start, so there is nothing to look for.
	expect([application.count(look), application.shows("text:Needs you to sign in")]).toEqual([0, false]);
	await application.press("role:radio[GPT-5.5 Codex]");
	expect(label(application, "Model and effort")).toBe("Model and effort: GPT-5.5 Codex, High");
});

test("offers no other agent in a session that started, and nothing to look for", async () => {
	const application = await open("./controls.tsx", WINDOW);

	await application.press("Update the threat model");
	await application.press(MODEL);
	expect(application.count("role:button[Look for agents again]")).toBe(0);
});

test("stops a turn with a button of its own, which no other one comes under", async () => {
	const application = await open("./controls.tsx", WINDOW);
	const places = () =>
		["label:Stop", "label:Add images", "id:send", "label:Prompt"].map((selector) => {
			const { x, width } = application.layout(selector) ?? {};

			return [x, width];
		});

	await application.press("Run plugins in JavaScript");

	const [stop, ...others] = places();

	await application.type("Prompt", "next");
	expect(places()).toEqual([stop, ...others]);

	await application.press("label:Stop");
	expect(places()).toEqual([[undefined, undefined], ...others]);
	expect([application.value("Prompt"), application.enabled("label:Send")]).toEqual(["next", true]);
	expect(names(application, "button")).toContain(
		"Run plugins in JavaScript, Active, 4 minutes ago. Host, Pi on MacBook Pro",
	);

	await application.keyboard.press("enter");
	expect([application.value("Prompt"), ...places()]).toEqual(["", stop, ...others]);

	// The second press of a double one does not stop what the first one sent.
	await application.press("label:Stop");
	expect(application.count("label:Stop")).toBe(1);
	await application.wait(600);
	await application.press("label:Stop");
	expect(application.count("label:Stop")).toBe(0);
});
