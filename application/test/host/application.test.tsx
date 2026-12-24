import type { HostSession } from "jade-client";
import type { App, OpenOptions } from "nsh/test";

import { expect, open, test } from "nsh/test";

import { NO_CLAIM, NO_CLAIM_REASON } from "./no-claim";

/** The clock stands still until the test moves it, so that a wait of the application takes no time. */
const WINDOW = { platform: "macos", width: 1200, height: 780, clock: {} } as const;

const LOG_FILE = "/state/jade/logs/host.log";

const PROJECTS = [{ identifier: "p-1", name: "Application" }];

function session(identifier: string, changes: Partial<HostSession> = {}): HostSession {
	return {
		identifier,
		agent: "claude-code",
		project: "p-1",
		title: identifier,
		state: "active",
		waitingForPerson: false,
		settlesAfterTurn: false,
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
async function openConnected(sessions = SESSIONS): Promise<App> {
	const application = await openApplication();

	await application.host.send("state", { kind: "connected" });
	await application.host.send("lists", { projects: PROJECTS, sessions });

	return application;
}

test("says nothing of the sessions before the host has given them", async () => {
	const application = await openApplication();

	expect(application.shows("text:There are no sessions yet.")).toBe(false);
	expect(application.shows("text:Connecting to the host…")).toBe(false);

	await application.wait(2000);
	expect(application.count("text:Connecting to the host…")).toBe(1);

	await application.host.send("state", { kind: "connected" });
	await application.host.send("lists", { projects: [], sessions: [] });
	expect(application.shows("text:Connecting to the host…")).toBe(false);
	expect(application.shows("text:There are no sessions yet.")).toBe(true);

	// Nothing that this version cannot do is offered.
	expect(application.shows("text:This version of Jade cannot start a session yet.")).toBe(true);
	expect(application.enabled("label:New session")).toBe(false);
});

test("opens the first session of the list once the host gives them, and says that its messages do not show", async () => {
	const application = await openConnected();

	expect(application.shows("role:header[Waiting for you]")).toBe(true);
	expect(application.shows("text:Application >> nth=1")).toBe(true);
	expect(application.count("text:Waits")).toBe(2);
	expect(application.shows("text:/does not show or send their messages yet/")).toBe(true);
});

test("keeps what the person writes, and sends nothing", async () => {
	const application = await openConnected();

	await application.type("label:Prompt", "Use the new names");
	await application.keyboard.press("enter");

	expect(application.value("label:Prompt")).toBe("Use the new names");
	expect(application.enabled("label:Send")).toBe(false);
	expect(application.enabled("label:New session")).toBe(false);

	// Under the composer is only what the host says: the project, which a session keeps.
	expect(application.shows("label:Project: Application")).toBe(true);
	for (const control of ["project", "model", "mode"]) expect(application.count(`id:${control}Picker`)).toBe(0);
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
	expect(application.shows("text:asked: open the log")).toBe(true);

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
		for (const shown of [title, failure.reason, LOG_FILE]) expect(application.texts()).toContain(shown);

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
	expect(application.shows("text:asked: try again")).toBe(true);
});

test("settles a session on the host, and brings it back", async () => {
	const application = await openConnected([session("Quiet")]);

	const run = async (command: string) => {
		await application.keyboard.press("mod+k");
		await application.press(`role:option[${command}]`);
	};

	await run("Settle the session");
	expect(application.shows("text:asked: settle Quiet")).toBe(true);

	// The list changes with the host, and not before.
	expect(application.shows("role:header[Active]")).toBe(true);
	await application.host.send("lists", { projects: PROJECTS, sessions: [session("Quiet", { state: "settled" })] });
	expect(application.shows("role:header[Active]")).toBe(false);

	await run("Bring the session back");
	expect(application.shows("text:asked: settle Quiet, bring back Quiet")).toBe(true);
});

test("says that a session of the host has no project", async () => {
	const application = await openConnected([session("Quiet", { project: undefined })]);

	expect(application.shows("label:Project: No project")).toBe(true);
	expect(application.count("id:projectMark")).toBe(0);
	expect(application.shows("text:/")).toBe(false);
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

test("says why it has no host when it cannot claim one", async () => {
	const application = await open("../../src/main.tsx", { ...WINDOW, modules: NO_CLAIM });

	expect(application.shows("text:The host did not start")).toBe(true);
	expect(application.shows(`text:${NO_CLAIM_REASON}`)).toBe(true);
	expect(application.shows("role:button[Open the log]")).toBe(false);
});
