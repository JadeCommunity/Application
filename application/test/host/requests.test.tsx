import type {
	FileSearchOutcome,
	ImageOutcome,
	ModelChoice,
	QuestionAnswer,
	RequestOutcome,
	SessionOutcome,
} from "jade-client";
import type { App } from "nsh/test";

import { expect, open, test } from "nsh/test";

/**
 * What the person asks of a real host: the one of `examples/scripted_host` in `jade-client`, in a state directory of its
 * own. `devenv tasks run application:host-test` sets both. The host stays from one test to the next, so their order counts.
 */

// A test reads only what is in sight.
const WINDOW = { platform: "macos", width: 800, height: 1600 } as const;

/** A debug host takes some seconds to load its plugin and to bring the sessions to their states. */
const STARTED = { timeout: 30_000 };

const SESSIONS = 5;

async function openWindow(): Promise<App> {
	const application = await open("./window.tsx", WINDOW);
	await application.waitUntil(() => application.count("id:session") >= SESSIONS, STARTED);

	return application;
}

/** What the requests of the window take. */
type Values = {
	project?: string;
	agent?: string;
	model?: ModelChoice;
	mode?: string;
	effort?: string;
	text?: string;
	prompt?: string;
	request?: string;
	question?: string;
	option?: string;
	value?: string;
	answer?: QuestionAnswer;
	images?: string[];
	enabled?: boolean;
	endsWork?: boolean;
	isOfProject?: boolean;
	query?: string;
	path?: string;
	mention?: string;
};

function outcome(application: App): string | undefined {
	return application.texts().find((text) => text.startsWith("{"));
}

/** Sends the request `name` of the window, and gives what came of it. */
async function ask(
	application: App,
	name: string,
	data: Values,
): Promise<RequestOutcome | SessionOutcome | FileSearchOutcome> {
	await application.host.send(name, data);
	await application.waitUntil(() => outcome(application) !== undefined, STARTED);

	return JSON.parse(outcome(application) ?? "") as RequestOutcome | SessionOutcome | FileSearchOutcome;
}

const DONE = { kind: "done" };
const failed = (reason: string, details = {}) => ({ kind: "failed", failure: { reason, ...details } });

test("sends nothing while the host is away", async () => {
	const application = await openWindow();
	await application.waitFor("text:Documentation, claude-code: settled", STARTED);

	try {
		// The scripted host goes once no session is active, and stays away until the window calls it.
		await application.press("label:Settle plugins");
		await application.press("label:Settle database");
		await application.waitFor("text:reconnecting", STARTED);

		expect(await ask(application, "prompt", { project: "application", text: "Go on" })).toMatchObject(
			failed("hostAway"),
		);
	} finally {
		// The next tests need the host, also when this one fails.
		await application.host.send("callHost", {});
	}

	await application.waitFor("text:connected", STARTED);
	await application.waitFor("text:Application, claude-code: active");
}, 60_000);

test("starts a session on a model, and says why it cannot", async () => {
	const application = await openWindow();
	const create = (data: Values) => ask(application, "create", { project: "plugins", agent: "pi", ...data });

	await application.waitFor("text:connected", STARTED);
	expect(await create({ agent: "old" })).toMatchObject(
		failed("agentNotReady", { state: "versionUnsupported", hint: "Update the agent to 1.0.0 or later." }),
	);

	expect(await create({ agent: "nobody" })).toMatchObject(failed("agentNotFound"));
	expect(await create({ project: "nothing" })).toMatchObject(failed("projectNotFound"));
	expect(await create({ model: { model: "huge" } })).toMatchObject(failed("modelNotOffered"));
	expect(await create({ model: { model: "large", effort: "high" } })).toMatchObject(failed("modelNotOffered"));

	expect(await create({ model: { model: "small", effort: "high" } })).toMatchObject({
		kind: "done",
		session: { agent: "pi", project: "plugins", state: "active" },
	});

	await application.waitFor("text:Plugins, pi: active");
}, 60_000);

test("starts a session in a permission mode, and in none that the agent does not offer", async () => {
	const application = await openWindow();
	const create = (agent: string, mode: string) => ask(application, "create", { agent, mode });

	// The modes come with the models, a moment after the agents.
	await application.waitFor("text:/^claude-code .* modes ask everything!, ask$/", STARTED);

	expect(await create("claude-code", "everything")).toMatchObject({ kind: "done" });
	expect(await create("claude-code", "nothing")).toMatchObject(failed("modeNotOffered"));
	expect(await create("pi", "ask")).toMatchObject(failed("modeNotOffered"));
}, 60_000);

test("has the host look for the agents again", async () => {
	const application = await openWindow();

	expect(await ask(application, "refresh", {})).toEqual(DONE);
	expect(application.shows("text:/^missing . missing/")).toBe(true);
}, 60_000);

test("sends a prompt, and answers what the agent asks for", async () => {
	const application = await openWindow();
	const prompt = { project: "application", text: "Go on" };
	const allow = (data: Values) =>
		ask(application, "allow", { project: "application", request: "request", option: "allow", ...data });

	expect(await ask(application, "prompt", prompt)).toEqual(DONE);
	await application.waitFor("text:Application, claude-code: waits");

	expect(await allow({ request: "nothing" })).toMatchObject(failed("permissionRequestNotFound"));
	expect(await allow({ option: "nothing" })).toMatchObject(failed("permissionOptionNotFound"));

	expect(await allow({})).toEqual(DONE);
	expect(await allow({})).toMatchObject(failed("permissionRequestNotPending", { status: "answered" }));
	await application.waitFor("text:Application, claude-code: active");
});

test("changes, moves and removes a prompt that waits for the turn", async () => {
	const application = await openWindow();
	const project = "application";
	const waiting = () => application.texts("id:queued");

	await application.host.send("open", { project });
	expect(await ask(application, "prompt", { project, text: "Go on" })).toEqual(DONE);
	await application.waitFor("text:Application, claude-code: waits");

	for (const text of ["First", "Second"]) expect(await ask(application, "prompt", { project, text })).toEqual(DONE);

	await application.waitUntil(() => waiting().join() === "First,Second");
	expect(await ask(application, "changeQueued", { project, text: "Changed" })).toEqual(DONE);
	expect(await ask(application, "changeQueued", { project, text: "", images: ["none"] })).toMatchObject(
		failed("imageNotFound"),
	);

	expect(await ask(application, "moveQueued", { project })).toEqual(DONE);
	await application.waitUntil(() => waiting().join() === "Second,Changed");

	expect(await ask(application, "removeQueued", { project, prompt: "none" })).toMatchObject(
		failed("queuedPromptNotFound"),
	);

	expect(await ask(application, "removeQueued", { project })).toEqual(DONE);
	expect(await ask(application, "removeQueued", { project })).toEqual(DONE);
	await application.waitUntil(() => waiting().length === 0);

	expect(await ask(application, "allow", { project, request: "request", option: "allow" })).toEqual(DONE);
	await application.waitFor("text:Application, claude-code: active");
}, 60_000);

test("answers a question, and dismisses one", async () => {
	const application = await openWindow();
	const answer = (data: QuestionAnswer) =>
		ask(application, "answer", { project: "host", question: "question", answer: data });

	const accepted: QuestionAnswer[] = [
		{ type: "choice", options: ["yes"] },
		{ type: "choice", options: [], text: "Later" },
		{ type: "dismissed" },
	];

	for (const good of accepted) {
		expect(await ask(application, "prompt", { project: "host", text: "Go on" })).toEqual(DONE);
		await application.waitFor("text:Host, pi: waits");

		// The question is a choice of one option, or a text in its place.
		expect(await answer({ type: "confirmation", confirmed: true })).toMatchObject(failed("answerInvalid"));
		expect(await answer({ type: "text", text: "yes" })).toMatchObject(failed("answerInvalid"));
		expect(await answer({ type: "choice", options: ["yes", "no"] })).toMatchObject(failed("answerInvalid"));
		expect(await answer({ type: "choice", options: ["yes"], text: "Later" })).toMatchObject(failed("answerInvalid"));
		expect(await answer({ type: "choice", options: [], text: " " })).toMatchObject(failed("answerInvalid"));
		expect(await answer({ type: "choice", options: [] })).toMatchObject(failed("answerInvalid"));

		expect(await answer(good)).toEqual(DONE);
		await application.waitFor("text:Host, pi: active");
	}
});

test("cancels a turn, and what waits with it", async () => {
	const application = await openWindow();

	await ask(application, "prompt", { project: "host", text: "Go on" });
	await application.waitFor("text:Host, pi: waits");

	expect(await ask(application, "cancel", { project: "host" })).toEqual(DONE);
	await application.waitFor("text:Host, pi: active");

	const late: Values = { project: "host", question: "question", answer: { type: "dismissed" } };
	expect(await ask(application, "answer", late)).toMatchObject(failed("questionNotPending", { status: "cancelled" }));

	// No agent runs this one since the host restarted.
	expect(await ask(application, "cancel", { project: "database" })).toMatchObject(failed("sessionNotOpen"));
	expect(await ask(application, "cancel", { project: "nothing" })).toMatchObject(failed("sessionNotFound"));
});

test("starts a session without a project", async () => {
	const application = await openWindow();
	const created = await ask(application, "create", { agent: "pi" });

	expect(created).toMatchObject({ kind: "done", session: { agent: "pi", state: "active" } });
	expect("session" in created && created.session.project).toBeUndefined();
	await application.waitFor("text:No project, pi: active");
});

test("brings a settled session back, and one that would settle after its turn", async () => {
	const application = await openWindow();

	expect(await ask(application, "settle", { project: "host" })).toEqual(DONE);
	await application.waitFor("text:Host, pi: settled");
	expect(await ask(application, "bringBack", { project: "host" })).toEqual(DONE);
	await application.waitFor("text:Host, pi: active");

	await ask(application, "prompt", { project: "host", text: "Go on" });
	await application.waitFor("text:Host, pi: waits");
	expect(await ask(application, "settle", { project: "host" })).toEqual(DONE);
	await application.waitFor("text:Host, pi: waits, then settles");
	expect(await ask(application, "bringBack", { project: "host" })).toEqual(DONE);
	await application.waitFor("text:Host, pi: waits");

	await ask(application, "cancel", { project: "host" });
	await application.waitFor("text:Host, pi: active");
	expect(await ask(application, "bringBack", { project: "nothing" })).toMatchObject(failed("sessionNotFound"));
});

/** A PNG of one pixel. */
const PIXEL = Uint8Array.from(
	atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="),
	(character) => character.charCodeAt(0),
);

/** What the requests of the window about images take. */
type ImageValues = { bytes?: number[]; images?: string[]; mediaTypes?: string[]; project?: string; image?: string };

/** Sends the request `name` about an image, and gives what came of it. */
async function askForImage<Outcome>(application: App, name: string, data: ImageValues): Promise<Outcome> {
	const outcome = () => application.texts("id:imageOutcome").join("");

	await application.host.send(name, data);
	await application.waitUntil(() => outcome() !== "", STARTED);

	return JSON.parse(outcome()) as Outcome;
}

test("sends an image to a model that takes it, and reads it back from the host", async () => {
	const application = await openWindow();
	const added = await askForImage<Extract<ImageOutcome, { kind: "added" }>>(application, "addImage", {
		bytes: [...PIXEL],
	});

	expect(added).toMatchObject({ kind: "added", image: { mediaType: "image/png", width: 1, height: 1 } });
	expect(await askForImage(application, "addImage", { bytes: [1, 2, 3] })).toEqual({
		kind: "refused",
		reason: "notImage",
	});

	// The session that another test started on the model `small`.
	const { file } = added.image;
	const prompt = { project: "plugins", text: "", images: [file] };

	expect(await askForImage(application, "fitImages", { images: [file], mediaTypes: ["image/png"] })).toEqual({
		images: [added.image],
		fit: true,
	});

	expect(await ask(application, "prompt", prompt)).toMatchObject(failed("imagesNotTaken"));
	expect(await ask(application, "prompt", { ...prompt, images: ["/etc/hosts"] })).toMatchObject(
		failed("imageInvalid", { position: 0 }),
	);

	expect(await ask(application, "choose", { project: "plugins", option: "model", value: "large" })).toEqual(DONE);
	expect(await ask(application, "prompt", prompt)).toEqual(DONE);

	await application.host.send("open", { project: "plugins" });
	await application.waitFor("text:/^entry . user . image \\S+ 1x1$/", STARTED);

	const entry = application.texts().find((text) => text.startsWith("entry | user | image")) ?? "";
	const [, , , identifier] = entry.replaceAll("| ", "").split(" ");
	const read = await askForImage(application, "readImage", { project: "plugins", image: identifier });

	expect(read).toMatchObject({ kind: "done" });
	expect(await askForImage(application, "readImage", { project: "plugins", image: identifier })).toEqual(read);
	expect(await askForImage(application, "readImage", { project: "plugins", image: "nothing" })).toMatchObject(
		failed("imageNotFound"),
	);

	await application.waitFor("text:Plugins, pi: waits");

	// The host forgets the image of a prompt that leaves the queue, and one that was read before is still here.
	const waiting = () => application.texts("id:queued");

	for (const count of [1, 2]) {
		expect(await ask(application, "prompt", prompt)).toEqual(DONE);
		await application.waitUntil(() => waiting().length === count, STARTED);
	}

	const [held, unread] = waiting().map((text) => text.split(" ")[1]);
	const readQueued = (image: string) => askForImage(application, "readImage", { project: "plugins", image });
	const before = await readQueued(held);
	expect(before).toMatchObject({ kind: "done" });

	for (const count of [1, 0]) {
		expect(await ask(application, "removeQueued", { project: "plugins" })).toEqual(DONE);
		await application.waitUntil(() => waiting().length === count, STARTED);
	}

	expect(await readQueued(held)).toEqual(before);
	expect(await readQueued(unread)).toMatchObject(failed("imageNotFound"));

	expect(await ask(application, "cancel", { project: "plugins" })).toEqual(DONE);
	await application.waitFor("text:Plugins, pi: active");
}, 60_000);

test("looks for files, and mentions one in a message", async () => {
	const application = await openWindow();
	const file = { path: "read me.md", kind: "file", mention: '@"read me.md"' };
	const found = { kind: "done", found: { files: [file], total: 1 } };
	const mention = (path: string) => ask(application, "mention", { project: "database", path, mention: `@"${path}"` });

	expect(await ask(application, "search", { project: "database", query: "me read" })).toMatchObject(found);
	expect(await ask(application, "search", { project: "database", isOfProject: true, query: "me" })).toMatchObject(
		found,
	);

	expect(await ask(application, "search", { project: "nothing", isOfProject: true, query: "" })).toMatchObject(
		failed("projectNotFound"),
	);

	expect(await mention("read me.md")).toEqual(DONE);
	expect(await mention("/etc/my hosts")).toMatchObject(failed("mentionOutside", { path: "/etc/my hosts" }));
}, 60_000);

test("changes the model of a session", async () => {
	const application = await openWindow();
	const choose = (option: string, value: string, effort?: string) =>
		ask(application, "choose", { project: "host", option, value, effort });

	expect(await choose("model", "large")).toEqual(DONE);

	// The models of the scripted agent have no levels of effort. The model changes all the same.
	expect(await choose("model", "small", "high")).toMatchObject(failed("effortNotSet"));
	expect(await choose("model", "huge")).toMatchObject(failed("configurationOptionValueInvalid"));
	expect(await choose("nothing", "large")).toMatchObject(failed("configurationOptionNotFound"));
});

test("turns a plugin off once the person agreed to end what its sessions do, and on again", async () => {
	const application = await openWindow();
	const turn = (values: Values) => ask(application, "switchPlugin", values);

	expect(await ask(application, "prompt", { project: "plugins", text: "Ask me" })).toEqual(DONE);
	await application.waitFor("text:Plugins, pi: waits", STARTED);

	expect(await turn({ enabled: false })).toMatchObject({ kind: "failed", failure: { reason: "sessionsWorking" } });
	await application.waitFor("text:Plugins, pi: waits");

	expect(await turn({ enabled: false, endsWork: true })).toEqual(DONE);
	await application.waitFor("text:Plugins, pi: active", STARTED);
	expect(await ask(application, "prompt", { project: "plugins", text: "Go on" })).toMatchObject(
		failed("agentNotReady", { state: "pluginOff" }),
	);

	expect(await turn({ enabled: true })).toEqual(DONE);
	expect(await ask(application, "prompt", { project: "plugins", text: "Ask me" })).toEqual(DONE);
	await application.waitFor("text:Plugins, pi: waits", STARTED);
}, 60_000);
