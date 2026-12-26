import type { App, OpenOptions } from "nsh/test";

import { describe, expect, open, test } from "nsh/test";

/** Longer than an event waits for others. */
const GATHERED = 1100;

const CARD = "text:Run the tests of the components with their coverage >> nth=0";

type Shown = { id: string; title: string; body: string; silent: boolean };

/** What the application starts with, beside its sessions. */
type Start = { permission?: "default" | "denied"; queued?: number; hasFamily?: boolean };

/** Something that the test does as the host or as another client. */
type Event = [name: string, data: { session: string; stopReason?: string; request?: string } | string];

async function openWindow(start: Start = {}, { storage, ...options }: OpenOptions = {}): Promise<App> {
	return open("./window.tsx", {
		platform: "macos",
		width: 1200,
		height: 780,
		clock: {},
		storage: { start: JSON.stringify(start), ...storage },
		...options,
	});
}

/** The application with its window closed by the person, as they leave it to its work. */
async function openAway(start?: Start, options?: OpenOptions): Promise<App> {
	const application = await openWindow(start, options);
	await application.window("main").pressClose();

	return application;
}

/** Sends events of the host that come together, and waits until what they bring shows. */
async function happen(application: App, ...events: Event[]) {
	for (const [name, data] of events) await application.host.send(name, data);

	await application.wait(GATHERED);
}

/** What the application asked of the system so far. */
function calls(application: App, name: string) {
	const all = JSON.parse(application.storage().calls ?? "[]") as { name: string; data?: Shown | string }[];

	return all.flatMap((call) => (call.name === name ? [call.data] : []));
}

const shown = (application: App) => calls(application, "show") as Shown[];

const closed = (application: App) => calls(application, "close");

const isVisible = (application: App) => application.window("main").state()?.visible === true;

describe("each event", () => {
	const cases: [string, Event, string][] = [
		["a permission", ["ask", { session: "work-0", request: "shell" }], "Host · Pi asks to run a command"],
		["a question", ["ask", { session: "work-0", request: "question" }], "Host · Pi has a question for you"],
		["a turn that finished", ["end", { session: "work-0", stopReason: "turnEnded" }], "Host · Pi finished."],
		["a turn that failed", ["end", { session: "work-0" }], "Host · Pi stopped before it finished."],
		[
			"a limit",
			["end", { session: "work-0", stopReason: "limitReached" }],
			"Host · Pi reached one of its limits and stopped.",
		],
	];

	for (const [name, event, body] of cases)
		test(`tells of ${name} with the window closed, and opens the session with a press`, async () => {
			const application = await openAway();
			expect(isVisible(application)).toBe(false);

			await happen(application, event);
			expect(shown(application)).toEqual([{ id: "session/work-0", title: "Work 0", body, silent: false }]);

			await application.host.send("press", "session/work-0");
			expect(isVisible(application)).toBe(true);
			expect(application.count("text:Work 0")).toBe(2);
		});

	test("has the request in sight after a press, and a press answers nothing", async () => {
		const application = await openAway();

		await happen(application, ["ask", { session: "runner", request: "shell" }]);
		await application.host.send("press", "session/runner");

		await application.wait(GATHERED);
		expect(application.shows(CARD)).toBe(true);
	});

	test("tells nothing of a turn that the person stopped", async () => {
		const application = await openAway();

		await happen(application, ["end", { session: "work-0", stopReason: "cancelled" }]);
		expect(shown(application)).toEqual([]);
	});

	test("tells nothing while the window has the keyboard", async () => {
		const application = await openWindow();

		await happen(
			application,
			["end", { session: "work-0", stopReason: "turnEnded" }],
			["ask", { session: "work-1", request: "shell" }],
		);

		await application.window("main").pressClose();
		await application.wait(GATHERED);
		expect(shown(application)).toEqual([]);
	});

	test("tells while the screen is locked over the window", async () => {
		const application = await openWindow();

		await application.setLifecycle("background");
		await happen(application, ["end", { session: "work-0", stopReason: "turnEnded" }]);
		expect(shown(application).length).toBe(1);
	});

	test("tells nothing of what was there as the application started", async () => {
		const application = await openAway();

		await application.wait(GATHERED);
		expect(shown(application)).toEqual([]);
	});

	test("tells nothing of an event that is turned off, and is silent without the sound", async () => {
		const notifications = { finished: false, sound: false };
		const application = await openAway({}, { storage: { "preferences/Default": JSON.stringify({ notifications }) } });

		await happen(application, ["end", { session: "work-0", stopReason: "turnEnded" }], ["end", { session: "work-1" }]);
		expect(shown(application).map(({ title, silent }) => [title, silent])).toEqual([["Work 1", true]]);
	});

	test("speaks the language of the person", async () => {
		const application = await openAway({}, { locale: "pt-BR" });

		await happen(application, ["ask", { session: "work-0", request: "shell" }]);
		expect(shown(application)[0].body).toBe("Host · Pi pede para executar um comando");
	});
});

describe("the queue", () => {
	test("tells nothing between two messages, and once when the last one is done", async () => {
		const application = await openAway({ queued: 1 });
		const end: Event = ["end", { session: "work-0", stopReason: "turnEnded" }];

		await happen(application, end);
		expect(shown(application)).toEqual([]);

		await happen(application, end);
		expect(shown(application).map(({ body }) => body)).toEqual(["Host · Pi finished."]);
	});

	test("tells once of a failure that pauses it, and that messages wait", async () => {
		const application = await openAway({ queued: 2 });

		await happen(application, ["end", { session: "work-0" }]);
		expect(shown(application).map(({ body }) => body)).toEqual([
			"Host · Pi stopped before it finished. The queued messages wait for you.",
		]);
	});
});

describe("several sessions", () => {
	test("tells of two that need the person apart, with one sound", async () => {
		const application = await openAway();

		await happen(
			application,
			["ask", { session: "work-0", request: "shell" }],
			["ask", { session: "work-1", request: "question" }],
		);

		expect(shown(application).map(({ title, silent }) => [title, silent])).toEqual([
			["Work 0", false],
			["Work 1", true],
		]);
	});

	test("tells of the others when the host does not answer for some, and of what waits without its kind", async () => {
		const application = await openAway();

		for (const session of ["work-0", "work-1"]) await application.host.send("silent", session);

		await happen(
			application,
			["ask", { session: "work-0", request: "shell" }],
			["end", { session: "work-1" }],
			["end", { session: "work-2", stopReason: "turnEnded" }],
		);

		await application.wait(3000);

		expect(shown(application).map(({ title, body }) => [title, body])).toEqual([
			["Work 0", "Host · Pi is waiting for your answer"],
			["Work 2", "Host · Pi finished."],
		]);
	});

	test("tells of ten that end within a second at once, and opens the one that failed", async () => {
		const application = await openAway();

		await happen(
			application,
			...Array.from({ length: 10 }, (_, index): Event => [
				"end",
				{ session: `work-${index}`, stopReason: index === 7 ? "refused" : "turnEnded" },
			]),
		);

		expect(shown(application)).toEqual([
			{
				id: "several/1",
				title: "10 sessions ended, 1 before they finished",
				body: "Work 7 · Work 0 · Work 1 · 7 more",
				silent: false,
			},
		]);

		await application.host.send("press", "several/1");
		expect(application.count("text:Work 7")).toBe(2);
	});
});

describe("a notification that has nothing left to do", () => {
	const waiting: Event = ["ask", { session: "work-0", request: "shell" }];
	const finished: Event = ["end", { session: "work-0", stopReason: "turnEnded" }];

	const cases: [string, Event, Event][] = [
		["another client answers", waiting, ["answer", "work-0"]],
		["the session is deleted", waiting, ["remove", "work-0"]],
		["the agent works again", finished, ["prompt", "work-0"]],
		["another client settles the session", finished, ["settle", "work-0"]],
	];

	for (const [name, before, after] of cases)
		test(`goes when ${name}`, async () => {
			const application = await openAway();

			await happen(application, before);
			expect([shown(application).length, closed(application)]).toEqual([1, []]);

			await application.host.send(...after);
			expect(closed(application)).toEqual(["session/work-0"]);
		});

	test("never shows when another client answers at once", async () => {
		const application = await openAway();

		await happen(application, waiting, ["answer", "work-0"]);
		expect(shown(application)).toEqual([]);
	});

	test("goes when the person opens the session by themselves", async () => {
		const application = await openAway();

		await happen(application, finished);
		await application.reopen();
		expect(closed(application)).toEqual([]);

		await application.press("text:Work 0");
		expect(closed(application)).toEqual(["session/work-0"]);
	});

	test("goes from several only with the last of them", async () => {
		const application = await openAway();
		const sessions = ["work-0", "work-1", "work-2"];

		await happen(application, ...sessions.map((session): Event => ["ask", { session, request: "shell" }]));

		expect(shown(application).map(({ title }) => title)).toEqual(["3 sessions wait for you"]);

		for (const session of sessions.slice(1)) await application.host.send("answer", session);

		expect(closed(application)).toEqual([]);
		await application.host.send("answer", "work-0");
		expect(closed(application)).toEqual(["several/1"]);
	});

	test("goes as the application starts, when an earlier run left it", async () => {
		const application = await openWindow();

		expect(calls(application, "closeAll").length).toBe(1);
	});
});

describe("the permission of the system", () => {
	const asked = (application: App) => calls(application, "request").length;

	test("is asked for once, as the person leaves an agent that works", async () => {
		const application = await openWindow({ permission: "default" });
		expect(asked(application)).toBe(0);

		await application.window("main").pressClose();
		await application.wait(GATHERED);
		expect(asked(application)).toBe(1);

		await application.reopen();
		await application.window("main").pressClose();
		await application.wait(GATHERED);
		expect(asked(application)).toBe(1);

		await happen(application, ["end", { session: "work-0", stopReason: "turnEnded" }]);
		expect(shown(application).length).toBe(1);
	});

	test("is never asked for when the person refused it, and the settings say so", async () => {
		const application = await openAway({ permission: "denied" });

		await happen(application, ["end", { session: "work-0", stopReason: "turnEnded" }]);
		expect([asked(application), shown(application)]).toEqual([0, []]);

		await application.reopen();
		await application.keyboard.press("mod+,");
		await application.press("role:tab[Notifications]");
		expect(application.shows("text:macOS does not show the notifications of Jade")).toBe(true);

		await application.press("id:setting >> text:Open System Settings");
		expect(application.openedUrls()).toEqual([
			"x-apple.systempreferences:com.apple.Notifications-Settings.extension?id=community.jade.application.development",
		]);
	});

	test("can be given from the settings, before the person leaves", async () => {
		const application = await openWindow({ permission: "default" });

		await application.keyboard.press("mod+,");
		await application.press("role:tab[Notifications]");
		await application.wait(GATHERED);
		expect(asked(application)).toBe(0);

		await application.press("id:setting >> text:Allow");
		expect([asked(application), application.count("id:setting >> text:Allow")]).toEqual([1, 0]);
	});
});

describe("the window", () => {
	test("comes back as it was, with what the person wrote", async () => {
		const application = await openWindow();

		await application.press("text:Work 3");
		await application.type("label:Prompt", "Half a sentence");
		await application.keyboard.press("mod+,");
		await application.window("main").pressClose();
		expect([application.windowIds(), isVisible(application), application.quit()]).toEqual([["main"], false, false]);

		await application.reopen();
		expect([isVisible(application), application.value("label:Prompt")]).toEqual([true, "Half a sentence"]);
	});

	test("opens for a link", async () => {
		const application = await openAway();

		await application.openWithUrl("jade://session/work-3");
		expect([isVisible(application), application.count("text:Work 3")]).toEqual([true, 2]);
	});
});

describe("sessions that an agent started", () => {
	const FAMILY = { hasFamily: true };
	const end = (session: string, stopReason?: string): Event => ["end", { session, stopReason }];

	test("tell of what they ask, from any depth", async () => {
		const application = await openAway(FAMILY);

		await happen(application, ["ask", { session: "deep", request: "shell" }]);
		expect(shown(application)).toMatchObject([
			{ id: "session/deep", title: "Session deep", body: "Host · Pi asks to run a command" },
		]);
	});

	test("say nothing as their turns end, because the one that started them hears it", async () => {
		const application = await openAway(FAMILY);

		await happen(application, end("first", "turnEnded"), end("deep"));
		expect(shown(application)).toEqual([]);
	});

	test("leave the end of the first one untold until none of them works", async () => {
		const application = await openAway(FAMILY);

		await happen(application, end("lead", "turnEnded"));
		expect(shown(application)).toEqual([]);

		await happen(application, end("first", "turnEnded"), end("deep", "turnEnded"), end("second", "turnEnded"));
		expect(shown(application)).toEqual([]);

		// The last report wakes it, and that turn is the end of all of it.
		await application.host.send("wake", "lead");
		await happen(application, end("lead", "turnEnded"));
		expect(shown(application)).toMatchObject([{ id: "session/lead", body: "Host · Pi finished." }]);
	});

	test("tell at once that the first one failed, because no report wakes it any more", async () => {
		const application = await openAway(FAMILY);

		await happen(application, end("lead"));
		expect(shown(application)).toMatchObject([{ id: "session/lead", body: "Host · Pi stopped before it finished." }]);
	});

	test("tell that the host paused one that others woke too often, from any depth", async () => {
		const application = await openAway(FAMILY);

		await happen(application, ["wakeTooOften", "second"]);
		expect(shown(application)).toMatchObject([
			{
				id: "session/second",
				body: "Host · Pi paused, because sessions woke it too often without a message from you.",
			},
		]);

		// Another client let it go on.
		await application.host.send("wake", "second");
		expect(closed(application)).toContain("session/second");
	});
});
