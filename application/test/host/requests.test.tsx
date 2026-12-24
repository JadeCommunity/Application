import type { HostAnswer, HostModelChoice, RequestOutcome, SessionOutcome } from "jade-client";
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
	model?: HostModelChoice;
	mode?: string;
	text?: string;
	request?: string;
	question?: string;
	option?: string;
	value?: string;
	answer?: HostAnswer;
};

function outcome(application: App): string | undefined {
	return application.texts().find((text) => text.startsWith("{"));
}

/** Sends the request `name` of the window, and gives what came of it. */
async function ask(application: App, name: string, data: Values): Promise<RequestOutcome | SessionOutcome> {
	await application.host.send(name, data);
	await application.waitUntil(() => outcome(application) !== undefined, STARTED);

	return JSON.parse(outcome(application) ?? "") as RequestOutcome | SessionOutcome;
}

const DONE = { kind: "done" };
const failed = (kind: string, details = {}) => ({ kind: "failed", failure: { kind, ...details } });

test("sends nothing while the host is away", async () => {
	const application = await openWindow();
	await application.waitFor("text:Documentation, claude-code: settled", STARTED);

	// The scripted host starts again once no session is active.
	await application.press("label:Settle plugins");
	await application.press("label:Settle database");
	await application.waitFor("text:reconnecting", STARTED);

	expect(await ask(application, "prompt", { project: "application", text: "Go on" })).toEqual(failed("hostAway"));

	await application.waitFor("text:connected", STARTED);
	await application.waitFor("text:Application, claude-code: active");
}, 60_000);

test("starts a session on a model, and says why it cannot", async () => {
	const application = await openWindow();
	const create = (data: Values) => ask(application, "create", { project: "plugins", agent: "pi", ...data });

	await application.waitFor("text:connected", STARTED);
	expect(await create({ agent: "old" })).toEqual(
		failed("agentNotReady", { state: "versionUnsupported", hint: "Update the agent to 1.0.0 or later." }),
	);

	expect(await create({ agent: "nobody" })).toEqual(failed("agentNotFound"));
	expect(await create({ project: "nothing" })).toEqual(failed("projectNotFound"));
	expect(await create({ model: { model: "huge" } })).toEqual(failed("modelNotOffered"));
	expect(await create({ model: { model: "large", effort: "high" } })).toEqual(failed("modelNotOffered"));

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
	expect(await create("claude-code", "nothing")).toEqual(failed("modeNotOffered"));
	expect(await create("pi", "ask")).toEqual(failed("modeNotOffered"));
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

	expect(await ask(application, "prompt", prompt)).toEqual(failed("turnRunning"));
	expect(await allow({ request: "nothing" })).toEqual(failed("askNotFound"));
	expect(await allow({ option: "nothing" })).toEqual(failed("answerInvalid"));

	expect(await allow({})).toEqual(DONE);
	expect(await allow({})).toEqual(failed("askNotPending", { status: "answered" }));
	await application.waitFor("text:Application, claude-code: active");
});

test("answers a question, and dismisses one", async () => {
	const application = await openWindow();
	const answer = (data: HostAnswer) =>
		ask(application, "answer", { project: "host", question: "question", answer: data });

	const accepted: HostAnswer[] = [
		{ kind: "choice", options: ["yes"] },
		{ kind: "choice", options: [], text: "Later" },
		{ kind: "dismissed" },
	];

	for (const good of accepted) {
		expect(await ask(application, "prompt", { project: "host", text: "Go on" })).toEqual(DONE);
		await application.waitFor("text:Host, pi: waits");

		// The question is a choice of one option, or a text in its place.
		expect(await answer({ kind: "confirmation", confirmed: true })).toEqual(failed("answerInvalid"));
		expect(await answer({ kind: "text", text: "yes" })).toEqual(failed("answerInvalid"));
		expect(await answer({ kind: "choice", options: ["yes", "no"] })).toEqual(failed("answerInvalid"));
		expect(await answer({ kind: "choice", options: ["yes"], text: "Later" })).toEqual(failed("answerInvalid"));
		expect(await answer({ kind: "choice", options: [], text: " " })).toEqual(failed("answerInvalid"));
		expect(await answer({ kind: "choice", options: [] })).toEqual(failed("answerInvalid"));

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

	const late: Values = { project: "host", question: "question", answer: { kind: "dismissed" } };
	expect(await ask(application, "answer", late)).toEqual(failed("askNotPending", { status: "cancelled" }));

	// No agent runs this one since the host restarted.
	expect(await ask(application, "cancel", { project: "database" })).toEqual(failed("sessionNotOpen"));
	expect(await ask(application, "cancel", { project: "nothing" })).toEqual(failed("sessionNotFound"));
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
	expect(await ask(application, "bringBack", { project: "nothing" })).toEqual(failed("sessionNotFound"));
});

test("changes the model of a session", async () => {
	const application = await openWindow();
	const choose = (option: string, value: string) => ask(application, "choose", { project: "host", option, value });

	expect(await choose("model", "large")).toEqual(DONE);
	expect(await choose("model", "huge")).toEqual(failed("optionValueInvalid"));
	expect(await choose("nothing", "large")).toEqual(failed("optionNotFound"));
});
