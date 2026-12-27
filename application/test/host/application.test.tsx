import type { Agent, CurrentTurn, OpenSessionChanges, Session, TranscriptEntry } from "jade-client";
import type { App, OpenOptions } from "nsh/test";

import { expect, open, test } from "nsh/test";

import { agentMessage, personMessage } from "../../src/sessions/messages";
import { NO_CLAIM, NO_CLAIM_REASON } from "./no-claim";

/** The clock stands still until the test moves it, so that a wait of the application takes no time. */
const WINDOW = { platform: "macos", width: 1200, height: 780, clock: {} } as const;

const LOG_FILE = "/state/jade/logs/host.log";

const PROJECTS = [{ identifier: "p-1", name: "Application", folder: "/work/application", folderExists: true }];

const AGENTS: Agent[] = [
	{
		identifier: "claude-code",
		name: "Claude Code",
		plugin: "claude-code",
		state: "installed",
		models: [{ value: "opus", name: "Opus", efforts: [{ value: "high", name: "High" }], defaultEffort: "high" }],
		modes: [
			{ value: "default", name: "Ask" },
			{ value: "bypassPermissions", name: "Bypass permissions", unrestricted: true },
		],
		defaultMode: "default",
	},
];

function session(identifier: string, changes: Partial<Session> = {}): Session {
	return {
		identifier,
		agent: "claude-code",
		project: "p-1",
		title: identifier,
		state: "active",
		waitingForPerson: false,
		settlesAfterTurn: false,
		queuePaused: false,
		wokenTooOften: false,
		createdAt: 0,
		updatedAt: 0,
		linesAdded: 0,
		linesRemoved: 0,
		...changes,
	};
}

const SESSIONS = [session("Settled one", { state: "settled" }), session("Waits", { waitingForPerson: true })];

async function openApplication(options: OpenOptions = {}): Promise<App> {
	return open("./application.tsx", { ...WINDOW, ...options });
}

/** Opens the application on a host that has `sessions`. */
async function openConnected(sessions = SESSIONS, options?: OpenOptions): Promise<App> {
	const application = await openApplication(options);

	await application.host.send("state", { kind: "connected" });
	await application.host.send("lists", { agents: AGENTS, projects: PROJECTS, sessions });

	return application;
}

test("says nothing of the sessions before the host has given them", async () => {
	const application = await openApplication();

	expect(application.shows("text:No sessions yet")).toBe(false);
	expect(application.shows("text:Connecting to the host…")).toBe(false);

	await application.wait(2000);
	expect(application.count("text:Connecting to the host…")).toBe(1);

	await application.host.send("state", { kind: "connected" });
	await application.host.send("lists", { projects: [], sessions: [] });
	expect(application.shows("text:Connecting to the host…")).toBe(false);

	// A host without a session opens on a new one.
	expect(application.count("text:New session")).toBe(2);
});

/** Everything that a host says of a session, for the first time. */
function whole(entries: TranscriptEntry[], changes: Partial<OpenSessionChanges> = {}): OpenSessionChanges {
	return {
		status: "ready",
		transcript: { length: entries.length, entries: entries.map((entry, index) => ({ index, entry })), pieces: [] },
		turn: { state: "idle", stopReason: "turnEnded" },
		options: [],
		waiting: [],
		closed: [],
		...changes,
	};
}

/** What the host was asked for, in order. */
function asked(application: App): string[] {
	const text = application.texts().find((shown) => shown.startsWith("asked: ")) ?? "";

	return text.slice("asked: ".length).split(", ").filter(Boolean);
}

test("opens the first session of the list once the host gives them, with its messages", async () => {
	const application = await openConnected();

	expect(application.shows("role:header[Waiting for you]")).toBe(true);
	expect(application.shows("text:Application >> nth=1")).toBe(true);
	expect(application.count("text:Waits")).toBe(2);
	expect(asked(application)).toEqual(["open Waits"]);

	await application.host.send("session", whole([personMessage("1", "Go"), agentMessage("2", "I am ")]));
	await application.host.send("session", {
		status: "ready",
		transcript: { length: 2, entries: [], pieces: [{ index: 1, block: 0, content: { type: "text", text: "on it." } }] },
		closed: [],
	});

	for (const text of ["Go", "I am on it."]) expect(application.shows(`text:${text}`)).toBe(true);

	// Its agent has not said what it offers yet, and the project cannot change.
	for (const control of ["project", "model", "mode"]) expect(application.count(`id:${control}Picker`)).toBe(0);
});

test("says why a session cannot be opened", async () => {
	const application = await openConnected();

	await application.host.send("session", { status: "failed", failure: { reason: "sessionNotFound" }, closed: [] });
	expect(application.shows("text:The host does not have this session any more.")).toBe(true);
});

const QUIET = [session("Quiet")];

test("sends a message, keeps the text until the host took it, and keeps what the person wrote meanwhile", async () => {
	const application = await openConnected(QUIET);
	await application.host.send("session", whole([personMessage("1", "Go")]));

	await application.type("label:Prompt", "Use the new names");
	await application.keyboard.press("enter");
	expect(asked(application)).toEqual(["open Quiet", "send Use the new names to Quiet"]);
	expect(application.value("label:Prompt")).toBe("Use the new names");
	expect(application.enabled("label:Sending…")).toBe(false);

	// Nothing goes twice.
	await application.keyboard.press("enter");
	expect(asked(application)).toHaveLength(2);

	await application.type("label:Prompt", "x");
	await application.host.send("answer", {});
	expect(application.value("label:Prompt")).toBe("x");
	expect(application.enabled("label:Send")).toBe(true);
});

test("keeps the text that the host did not take, and says why", async () => {
	const application = await openConnected([...QUIET, session("Other", { updatedAt: -1 })]);

	await application.type("label:Prompt", "Go on");
	await application.keyboard.press("enter");
	await application.host.send("answer", { failure: { reason: "turnRunning" } });

	const failure = "text:/^Jade could not send the message\\. The agent is still working/";
	expect([application.value("label:Prompt"), application.shows(failure)]).toEqual(["Go on", true]);

	// It is about this session, and shows only there.
	await application.press("text:Other");
	expect(application.shows(failure)).toBe(false);
	await application.press("text:Quiet");
	expect(application.shows(failure)).toBe(true);

	await application.keyboard.press("enter");
	expect(application.shows(failure)).toBe(false);
});

test("keeps a message that a host that stops did not take, and says to send it again", async () => {
	const application = await openConnected(QUIET);

	await application.type("label:Prompt", "Go on");
	await application.keyboard.press("enter");
	await application.host.send("answer", { failure: { reason: "hostStopping" } });

	expect(application.value("label:Prompt")).toBe("Go on");
	expect(application.shows("text:/The host is restarting and did not take this\\. Send it again/")).toBe(true);

	await application.keyboard.press("enter");
	expect(asked(application).at(-1)).toBe("send Go on to Quiet");
	expect(asked(application)).toHaveLength(3);
});

/** The application with a text in a new session, which was sent. */
async function openStarting(): Promise<App> {
	const application = await openConnected(QUIET);

	await application.keyboard.press("mod+n");
	await application.type("label:Prompt", "Draw the shell");
	await application.keyboard.press("enter");

	return application;
}

const STARTED = session("s-9", { title: "Its own title", updatedAt: 1, state: "working" });
const RUNNING: CurrentTurn = { state: "running" };

test("starts a session on the host, and keeps its text in the middle until the host took it", async () => {
	const application = await openStarting();
	const lists = { agents: AGENTS, projects: PROJECTS, sessions: [...QUIET, STARTED] };

	expect(asked(application).slice(1)).toEqual(["create p-1 claude-code opus high default"]);
	const middle = application.layout("id:composer")?.y ?? 0;

	// The host can take its time, and lists the session before its first message is there.
	await application.wait(3000);
	await application.host.send("answer", { session: STARTED });
	await application.host.send("lists", lists);
	expect(asked(application).slice(2)).toEqual(["open s-9", "send Draw the shell to s-9"]);
	expect(application.layout("id:composer")?.y).toBe(middle);
	expect(application.value("label:Prompt")).toBe("Draw the shell");
	expect([application.count("text:Its own title"), application.count("id:draftRow")]).toEqual([0, 1]);

	await application.host.send("session", whole([personMessage("1", "Draw the shell")], { turn: RUNNING }));
	await application.host.send("answer", {});
	await application.wait(1000);

	expect(application.layout("id:composer")?.y).toBeGreaterThan(middle);
	expect([application.value("label:Prompt"), application.count("id:draftRow")]).toEqual(["", 0]);
	expect([application.count("text:Its own title"), application.count("text:Draw the shell")]).toEqual([2, 1]);
	expect(application.count("label:Stop")).toBe(1);

	// The host follows the session once, and not again as it comes to the front.
	expect(asked(application)).toHaveLength(4);
});

test("keeps the text of a session that the host did not start, and says why", async () => {
	const application = await openStarting();
	const failure = "text:/^Jade could not start the session\\. The folder of the project is not in its place: .work.a/";

	await application.host.send("answer", { failure: { reason: "projectFolderMissing", folder: "/work/a" } });
	expect([application.value("label:Prompt"), application.shows(failure)]).toEqual(["Draw the shell", true]);

	await application.press("text:Quiet");
	expect(application.shows(failure)).toBe(false);

	await application.press("id:draftRow");
	await application.keyboard.press("enter");
	expect(asked(application).filter((name) => name.startsWith("create"))).toHaveLength(2);
});

test("opens the session with its text when the host started it and did not take the message", async () => {
	const application = await openStarting();

	await application.host.send("answer", { session: STARTED });
	await application.host.send("lists", { projects: PROJECTS, sessions: [...QUIET, STARTED] });
	await application.host.send("answer", {
		failure: { reason: "agentNotReady", state: "missing", hint: "Install it." },
	});

	expect(application.count("text:Its own title")).toBe(2);
	expect(application.value("label:Prompt")).toBe("Draw the shell");
	expect(application.shows("text:Jade could not send the message. Install it.")).toBe(true);
});

test("leaves a person where they went while the session starts", async () => {
	const application = await openStarting();

	await application.press("text:Quiet");
	await application.type("label:Prompt", "Something else");
	await application.host.send("answer", { session: STARTED });
	await application.host.send("lists", { projects: PROJECTS, sessions: [...QUIET, STARTED] });
	await application.host.send("answer", {});

	expect(application.value("label:Prompt")).toBe("Something else");
	expect([application.count("text:Quiet"), application.count("id:draftRow")]).toEqual([2, 0]);
	expect(asked(application)).not.toContain("open s-9");

	await application.press("text:Its own title");
	expect([application.value("label:Prompt"), asked(application).at(-1)]).toEqual(["", "open s-9"]);
});

test("sends nothing while the host is away, and goes on when it is back", async () => {
	const application = await openConnected(QUIET);

	await application.type("label:Prompt", "Go on");
	await application.host.send("state", { kind: "reconnecting" });
	await application.keyboard.press("enter");
	expect([application.enabled("label:Send"), application.value("label:Prompt")]).toEqual([false, "Go on"]);

	await application.host.send("state", { kind: "connected" });
	await application.keyboard.press("enter");
	expect(asked(application).at(-1)).toBe("send Go on to Quiet");
});

for (const [answer, openFolder, added, message] of [
	[
		"adds the folder that the person picks",
		() => "/work/Ideias e Código",
		["add /work/Ideias e Código"],
		"the test does",
	],
	["adds nothing when the person closes the dialog", () => null, [], undefined],
	["says why the dialog did not open", () => Promise.reject(new Error("no panel")), [], "no panel"],
] as const)
	test(`${answer} for a new project`, async () => {
		const application = await openConnected(QUIET, {
			modules: { "nsh/desktop": { "FileDialog.openFolder": openFolder } },
		});

		await application.keyboard.press("mod+n");
		await application.press("id:projectPicker");
		await application.press("text:New project");

		expect(asked(application).slice(1)).toEqual(added);
		expect(application.count("text:/^Jade could not add the project/")).toBe(message ? 1 : 0);

		if (message) expect(application.shows(`text:/${message}/`)).toBe(true);
	});

/** A model that takes only PNG, as the agent of an open session offers it. */
const PNG_ONLY: OpenSessionChanges["options"] = [
	{
		identifier: "model",
		category: "model",
		name: "Model",
		control: {
			type: "select",
			currentValue: "opus",
			choices: [{ value: "opus", name: "Opus", images: { mediaTypes: ["image/png"] } }],
		},
	},
];

test("makes the images fit the model, sends them, and lets go of what no message needs", async () => {
	const application = await openConnected(QUIET);
	await application.host.send("session", whole([personMessage("1", "Go")], { options: PNG_ONLY }));

	await application.dropFiles("id:transcript", ["file:///pictures/a.png", "file:///pictures/b.gif"]);
	expect(asked(application)).toEqual([
		"open Quiet",
		"add file:///pictures/a.png file:///pictures/b.gif",
		"fit /images/a.png /images/b.gif for image/png",
		"fit /images/a.png /images/b.png for image/png",
		"forget /images/b.gif",
	]);

	expect(application.shows("id:imagesProblem")).toBe(false);

	await application.press("label:Send");
	expect(asked(application).at(-1)).toBe("send  to Quiet with /images/a.png /images/b.png");
	expect(application.count("id:draftImage")).toBe(2);

	await application.host.send("answer", {});
	expect(asked(application).at(-1)).toBe("forget /images/a.png /images/b.png");
	expect(application.shows("id:draftImage")).toBe(false);
});

test("gets the image of a message once the host is back", async () => {
	const application = await openConnected(QUIET);
	const image = { image: "i-1", mediaType: "image/png", length: 68, width: 640, height: 480 } as const;
	const reads = () => asked(application).filter((call) => call === "read i-1 of Quiet").length;

	await application.host.send("state", { kind: "reconnecting" });
	await application.host.send("session", whole([personMessage("1", "Look", [image])]));
	expect(application.shows("label:Image did not load. Press to try again.")).toBe(true);
	expect(reads()).toBe(1);

	// A test has no file for the image, so it is asked for once more after that.
	await application.host.send("state", { kind: "connected" });
	expect(reads()).toBe(3);
});

test("stops a turn, and says when the host could not", async () => {
	const application = await openConnected(QUIET);
	await application.host.send("session", whole([personMessage("1", "Go")], { turn: RUNNING }));

	await application.press("label:Stop");
	expect(asked(application).at(-1)).toBe("cancel Quiet");

	await application.host.send("answer", { failure: { reason: "sessionNotOpen" } });
	expect(application.shows("text:/^Jade could not stop the agent\\. The agent is not running/")).toBe(true);
});

test("tells of a lost host after two seconds, and keeps everything that the person reads and writes", async () => {
	const application = await openConnected();
	await application.type("label:Prompt", "Half a sentence");

	await application.host.send("state", { kind: "reconnecting", logFile: LOG_FILE });
	await application.wait(1900);
	expect(application.shows("text:Reconnecting to the host…")).toBe(false);

	await application.wait(100);
	expect(application.shows("text:Reconnecting to the host…")).toBe(true);
	expect(application.count("text:Waits")).toBe(2);
	expect(application.value("label:Prompt")).toBe("Half a sentence");

	await application.press("role:button[Open the log]");
	expect(asked(application).at(-1)).toBe("open the log");

	// The press gave the caret back.
	await application.keyboard.press("backspace");
	expect(application.value("label:Prompt")).toBe("Half a sentenc");

	await application.host.send("state", { kind: "connected" });
	expect(application.shows("text:Reconnecting to the host…")).toBe(false);
	expect(application.value("label:Prompt")).toBe("Half a sentenc");
});

test("does not blink for a host that is away for less than two seconds", async () => {
	const application = await openConnected();

	await application.host.send("state", { kind: "reconnecting" });
	await application.wait(1900);
	await application.host.send("state", { kind: "connected" });
	await application.wait(5000);

	expect(application.shows("text:Reconnecting to the host…")).toBe(false);
});

test("offers no log when there is none", async () => {
	const application = await openConnected();

	await application.host.send("state", { kind: "reconnecting" });
	await application.wait(2000);

	expect(application.shows("text:Reconnecting to the host…")).toBe(true);
	expect(application.shows("role:button[Open the log]")).toBe(false);
});

for (const { locale, title, tryAgain, trying, openLog } of [
	{
		locale: "en-US",
		title: "The host did not start",
		tryAgain: "Try again",
		trying: "Trying again…",
		openLog: "Open the log",
	},
	{
		locale: "pt-BR",
		title: "O host não iniciou",
		tryAgain: "Tentar de novo",
		trying: "Tentando de novo…",
		openLog: "Abrir o log",
	},
])
	test(`says why the host did not start and what to do, in ${locale}`, async () => {
		const application = await openApplication({ locale });
		const failure = { kind: "notStarted", reason: "jade: the configuration: unknown key", logFile: LOG_FILE };

		await application.host.send("state", failure);
		for (const shown of [title, failure.reason]) expect(application.texts()).toContain(shown);

		await application.press(`role:button[${openLog}]`);
		await application.press(`role:button[${tryAgain}]`);
		expect(application.shows("text:asked: open the log, try again")).toBe(true);

		// The reason stays while the application tries, and the button says that it does.
		expect(application.shows(`text:${failure.reason}`)).toBe(true);
		expect(application.shows(`role:button[${trying}]`)).toBe(true);

		await application.host.send("state", { ...failure, reason: "jade: another reason" });
		expect(application.shows("text:jade: another reason")).toBe(true);
		expect(application.shows(`role:button[${tryAgain}]`)).toBe(true);
	});

for (const { host, title, reason } of [
	{ host: { minimum: 1, maximum: 1 }, title: "The host is older than Jade", reason: /needs version 2–3 .* has 1\./ },
	{ host: { minimum: 4, maximum: 4 }, title: "Jade is older than the host", reason: /needs version 4 .* has 2–3\./ },
])
	test(`says which side to update when ${title}`, async () => {
		const application = await openApplication();

		await application.host.send("state", {
			kind: "versionNotSupported",
			application: { minimum: 2, maximum: 3 },
			host,
		});

		expect(application.shows(`text:${title}`)).toBe(true);
		expect(application.texts().some((text) => reason.test(text))).toBe(true);
	});

test("keeps the sessions in sight when the host comes back with a version that is not supported", async () => {
	const application = await openConnected();
	const versions = { application: { minimum: 1, maximum: 1 }, host: { minimum: 2, maximum: 2 } };

	await application.host.send("state", { kind: "reconnecting" });
	await application.host.send("state", { kind: "versionNotSupported", ...versions });

	expect(application.count("text:Waits")).toBe(2);
	expect(application.texts().some((text) => text.startsWith("The host needs version 2"))).toBe(true);

	await application.press("role:button[Try again]");
	expect(asked(application).at(-1)).toBe("try again");
});

test("settles a session on the host, and brings it back", async () => {
	const application = await openConnected([session("Quiet")]);

	const run = async (command: string) => {
		await application.keyboard.press("mod+k");
		await application.press(`role:option[${command}]`);
	};

	await run("Settle the session");
	expect(asked(application).at(-1)).toBe("settle Quiet");

	// The list changes with the host, and not before.
	expect(application.shows("role:header[Active]")).toBe(true);
	await application.host.send("lists", { projects: PROJECTS, sessions: [session("Quiet", { state: "settled" })] });
	expect(application.shows("role:header[Active]")).toBe(false);

	await run("Bring the session back");
	expect(asked(application).at(-1)).toBe("bring back Quiet");
});

test("says that a session of the host has no project", async () => {
	const application = await openConnected([session("Quiet", { project: undefined })]);

	expect(application.shows("text:No project")).toBe(true);
	expect(application.count("id:projectMark")).toBe(0);
	expect(application.shows("text:/")).toBe(false);
});

test("settles a session that works once its turn ends, and says so when it does not happen", async () => {
	const application = await openConnected([session("Busy", { state: "working" })]);

	await application.keyboard.press("mod+k");
	await application.press("role:option[Settle the session when the agent is done]");
	expect(asked(application).at(-1)).toBe("settle Busy");

	await application.host.send("session", whole([personMessage("1", "Go")], { turn: RUNNING }));
	const settling = session("Busy", { state: "working", settlesAfterTurn: true });
	await application.host.send("lists", { projects: PROJECTS, sessions: [settling] });
	expect(application.shows("text:Claude Code is working. The session settles when it finishes.")).toBe(true);

	await application.keyboard.press("mod+k");
	await application.press("role:option[Keep the session active]");
	expect(asked(application).at(-1)).toBe("bring back Busy");
});

test("says that the open session was deleted when it goes, and offers a new one", async () => {
	const application = await openConnected([session("Quiet"), session("Other", { updatedAt: -1 })]);

	await application.host.send("lists", { projects: PROJECTS, sessions: [], removed: ["Quiet"] });
	expect(application.shows("text:“Quiet” was deleted")).toBe(true);

	// The other one is the button over the list.
	await application.press("role:button[New session] >> nth=1");
	expect(application.count("text:New session")).toBe(2);
	await application.keyboard.press("a");
	expect(application.value("label:Prompt")).toBe("a");
});

test("does not settle a session while the host is away", async () => {
	const application = await openConnected([session("Quiet")]);

	await application.host.send("state", { kind: "reconnecting" });
	await application.keyboard.press("mod+k");

	expect(application.enabled("role:option[Settle the session]")).toBe(false);
});

test("opens the session of a link once the host has given it", async () => {
	const application = await openApplication({ urlScheme: "jade://session/Quiet" });

	expect(application.shows("text:/^The session of this link/")).toBe(false);

	await application.host.send("state", { kind: "connected" });
	await application.host.send("lists", { projects: PROJECTS, sessions: [...SESSIONS, session("Quiet")] });

	expect(application.shows("text:/^The session of this link/")).toBe(false);
	expect(application.count("text:Quiet")).toBe(2);
});

for (const [locale, name] of [
	["en-US", "Development"],
	["pt-BR", "Desenvolvimento"],
])
	test(`says at the top of the sidebar that it is the copy in development, in ${locale}`, async () => {
		const application = await open("../../src/main.tsx", { ...WINDOW, locale, modules: NO_CLAIM });

		expect(application.shows(`text:${name}`)).toBe(true);
	});

test("says why it has no host when it cannot claim one", async () => {
	const application = await open("../../src/main.tsx", { ...WINDOW, modules: NO_CLAIM });

	expect(application.shows("text:The host did not start")).toBe(true);
	expect(application.shows(`text:${NO_CLAIM_REASON}`)).toBe(true);
	expect(application.shows("role:button[Open the log]")).toBe(false);
});

test("shows the plugins of the host in the settings once it is there, and sends it what the person changes", async () => {
	const application = await open("./application.tsx", { platform: "macos", width: 1200, height: 780 });
	const plugins = (program: string, source: "default" | "client") => ({
		plugins: [
			{
				plugin: "pi",
				version: "0.1.0",
				builtIn: true,
				settings: [
					{
						key: "program",
						title: "Program",
						source,
						control: { type: "text", value: program, default: "pi", choices: [] },
					},
				],
			},
		],
		failed: [{ plugin: "weather", reason: "no manifest" }],
	});

	await application.keyboard.press("mod+,");
	await application.press("role:tab[Plugins]");
	expect(application.shows("text:The plugins show here once Jade is connected to the host.")).toBe(true);

	await application.host.send("plugins", plugins("pi", "default"));
	await application.host.send("state", { kind: "connected" });
	await application.waitFor("text:The host says: no manifest");

	await application.press("text:Pi");
	await application.clear("label:Program");
	await application.type("label:Program", "pi-next");
	await application.keyboard.press("enter");
	expect(asked(application)).toEqual(['change program of pi to {"type":"text","value":"pi-next"}']);

	// Return again while the host has not answered sends nothing more, and the answer can come before the change.
	await application.keyboard.press("enter");
	await application.host.send("answer", {});
	await application.host.send("plugins", plugins("pi-next", "client"));
	expect(application.value("label:Program")).toBe("pi-next");

	await application.press("label:Restore the default of Program: pi");
	expect(asked(application)).toHaveLength(2);
	expect(asked(application).at(-1)).toBe("change program of pi to undefined");
});

/** A phone starts at the list, whose page has none of the notices of a conversation. */
const PHONE = { platform: "android", width: 393, height: 852, safeArea: { top: 59, bottom: 34 } } as const;

const STATUS = "id:hostStatus";

/** A loss shows after two seconds, so that a short one does not blink (D-0140). */
const NOTICE_DELAY = 2100;

test("says in the list of a phone why the host did not start, with a way to try again", async () => {
	const application = await openApplication(PHONE);
	const failure = { kind: "notStarted", reason: "jade: the configuration: unknown key", logFile: LOG_FILE };

	expect(application.shows(STATUS)).toBe(false);

	await application.host.send("state", failure);

	for (const shown of ["The host did not start", failure.reason])
		expect(application.shows(`${STATUS} >> text:${shown}`)).toBe(true);

	await application.press(`${STATUS} >> label:Open the log`);
	await application.press(`${STATUS} >> label:Try again`);
	expect(application.shows("text:asked: open the log, try again")).toBe(true);
	expect(application.shows(`${STATUS} >> label:Trying again…`)).toBe(true);

	await application.host.send("state", { kind: "connected" });
	expect(application.shows(STATUS)).toBe(false);
});

test("says over the sessions of a phone that the host is away, once that lasts", async () => {
	const application = await openConnected(SESSIONS, PHONE);

	await application.host.send("state", { kind: "reconnecting" });
	expect(application.shows(STATUS)).toBe(false);

	await application.wait(NOTICE_DELAY);
	expect(application.shows(`${STATUS} >> text:Reconnecting to the host…`)).toBe(true);
	expect(application.shows("text:Waits")).toBe(true);

	// There is nothing to press, because it goes on by itself.
	expect(application.count(`${STATUS} >> role:button`)).toBe(0);

	await application.host.send("state", { kind: "connected" });
	expect(application.shows(STATUS)).toBe(false);
});

test("keeps the notice of the host beside the list where both show", async () => {
	const application = await openConnected(SESSIONS, { ...PHONE, width: 1100 });

	await application.host.send("state", { kind: "reconnecting" });
	await application.wait(NOTICE_DELAY);
	expect(application.shows(STATUS)).toBe(false);
	expect(application.shows("text:Reconnecting to the host…")).toBe(true);
});

test("asks again with the numbers of the host when more goes than the person agreed to", async () => {
	const application = await openConnected([session("Lead"), session("Other", { updatedAt: -60_000 })]);

	application.onDialog(() => "Delete");
	await application.rightClick("text:Lead >> nth=0");
	await application.press("role:menuitem[Delete the session…]");
	expect(asked(application)).toContain("delete Lead which rests with 0 of which 0 work");

	const deletion = { works: true, started: 2, startedWorking: 1 };

	await application.host.send("answer", { failure: { reason: "deletionNotAgreed", deletion } });
	expect(asked(application)).toContain("delete Lead which works with 2 of which 1 work");
	expect(application.dialogs().map(({ message }) => message?.split("\n")[0])).toEqual([
		"Its conversation is deleted for good.",
		"Its conversation is deleted for good. Its agent has not finished, and it stops now. The 2 sessions under it go too. The agent of 1 of them has not finished, and it stops now.",
	]);

	// The answer can come before the list says it, and what takes the place of the session is there at once.
	await application.host.send("answer", {});
	expect(application.count("text:Lead")).toBe(0);
	expect(asked(application)).toContain("open Other");
	expect(application.shows("text:“Lead” was deleted")).toBe(false);
});

test("has nothing to say when another device deleted the session first", async () => {
	const application = await openConnected([session("Lead"), session("Other", { updatedAt: -60_000 })]);

	application.onDialog(() => "Delete");
	await application.rightClick("text:Lead >> nth=0");
	await application.press("role:menuitem[Delete the session…]");
	await application.host.send("lists", {
		agents: AGENTS,
		projects: PROJECTS,
		sessions: [],
		removed: ["Lead"],
	});

	await application.host.send("answer", { failure: { reason: "sessionNotFound", session: "Lead" } });

	expect(asked(application)).toContain("open Other");
	expect(application.shows("text:Jade could not delete the session.")).toBe(false);
});
