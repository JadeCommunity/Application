import type { App } from "nsh/test";

import { describe, expect, open, test } from "nsh/test";

const WINDOW = { platform: "macos", width: 1200, height: 780 } as const;
const REST = 600;

/** The titles of the round, whose sessions are one level deep. */
const ROUND = "Round 6 of Jade";
const RING = "T-0182 Ring as a button, and the line of the sidebar";
const LAST = "The tests of CON and NUL";

/** The one under that of the ring, and one that ended. */
const NEXT = "T-0195 The queue in the composer";
const FINISHED = "T-0030 Notifications";

const ROW_HEIGHT = 28;

/** The rows under a session, by the titles and the states that a screen reader says. */
const ROW = "id:startedRow";

async function openLevels(options = {}): Promise<App> {
	return open("./levels.tsx", { ...WINDOW, clock: {}, ...options });
}

async function openSession(application: App, title: string) {
	await application.press(`text:${title} >> nth=0`);
	await application.wait(REST);
}

/** The row of a session that others are under. */
const head = (title: string) => `role:button[/^${title}, .*Jade, Pi on MacBook Pro/]`;
const row = (title: string) => `${ROW} >> text:${title}`;
const rowNamed = (label: string) => `role:button[${label}]`;

const press = async (application: App, ...keys: string[]) => {
	for (const key of keys) await application.keyboard.press(key);
};

describe("the sessions under another one in the list", () => {
	test("are one level deep, with how many are under each", async () => {
		const application = await openLevels();

		expect(application.shows(rowNamed("Files and paths, Waiting for its sessions, 4 under it"))).toBe(true);
		expect(application.shows(rowNamed("Sockets, Working, 1 under it"))).toBe(true);

		for (const title of ["Long paths", "Names that Windows keeps", "Named pipes"])
			expect(application.shows(row(title))).toBe(false);
	});

	test("have a row from any level when they wait for the person, one press from the request", async () => {
		const application = await openLevels();

		await application.press(rowNamed(`${LAST}, Waiting for you, Under A name with a dot at its end`));
		await application.wait(REST);
		expect(application.shows("id:request")).toBe(true);
	});

	test("fold into the line of the session, which still says who waits", async () => {
		const application = await openLevels();
		const count = application.count(ROW);

		expect(application.shows("text:2 waiting for you · 3 working")).toBe(true);
		await application.press("id:foldStarted >> nth=0");
		await application.wait(REST);
		expect(application.count(ROW)).toBe(count - 5);
		expect(application.shows("text:2 waiting for you · 3 working")).toBe(true);
		expect(application.shows(rowNamed(`/^${ROUND}, Waiting for you, 6 minutes ago/`))).toBe(true);
	});

	test("leave out those that ended, however they ended", async () => {
		const application = await openLevels();

		for (const title of [FINISHED, "T-0173 Speed of the application, five times"])
			expect(application.shows(row(title))).toBe(false);

		expect(application.count("text:/finished/i")).toBe(0);
	});

	test("are a group with their number for a screen reader", async () => {
		const application = await openLevels();

		expect(application.shows(`label:5 sessions under ${ROUND}`)).toBe(true);
		expect(application.shows("label:1 session under Documentation of the settings")).toBe(true);
	});

	test("close the row of one that ends", async () => {
		const application = await openLevels();
		const top = () => application.layout(row(NEXT))?.y ?? 0;
		const before = top();

		application.clock?.pause();
		await application.host.send("endTurn", "ring");
		expect(top()).toBe(before);

		await application.clock?.runFor(100);
		expect(top()).toBeLessThan(before);
		expect(top()).toBeGreaterThan(before - ROW_HEIGHT);

		await application.clock?.runFor(REST);
		expect(application.shows(row(RING))).toBe(false);
		expect(top()).toBe(before - ROW_HEIGHT);
		expect(application.shows("text:2 waiting for you · 2 working")).toBe(true);
	});

	test("take the row away at once for a person who asks for less motion", async () => {
		const application = await openLevels({ reducedMotion: true });
		const count = application.count(ROW);

		application.clock?.pause();
		await application.host.send("endTurn", "ring");
		expect(application.count(ROW)).toBe(count - 1);
	});

	test("keep the row of the open one as it ends, in its place, until another one opens", async () => {
		const application = await openLevels();

		await openSession(application, RING);
		const place = application.layout(row(RING))?.y;

		await application.host.send("endTurn", "ring");
		await application.wait(REST);
		expect(application.shows(rowNamed(`${RING}, Finished`))).toBe(true);
		expect(application.layout(row(RING))?.y).toBe(place);

		await openSession(application, ROUND);
		expect(application.shows(row(RING))).toBe(false);
	});

	test("have a row for one that opens from the panel after it ended", async () => {
		const application = await openLevels();

		await openSession(application, ROUND);
		await press(application, "mod+alt+b");
		await application.press("id:finishedStarted");
		await application.press(`id:startedItem >> text:${FINISHED}`);
		await application.wait(REST);
		expect(application.shows(rowNamed(`${FINISHED}, Finished`))).toBe(true);
	});

	test("are all over, and the session looks like one that started none", async () => {
		const application = await openLevels();

		await application.host.send("endTurn", "two-2");
		await application.wait(REST);
		expect(application.shows("role:button[/^Documentation of the settings, Active, 9 minutes ago/]")).toBe(true);
		expect(application.shows(row("Pictures for the pages"))).toBe(false);
		expect(application.count("id:foldStarted")).toBe(3);
		expect(application.count("id:startedRows")).toBe(3);
	});

	test("say that a text for one was not sent", async () => {
		const application = await openLevels();

		await openSession(application, RING);
		await application.type("label:Prompt", "Later");
		await openSession(application, ROUND);
		expect(application.shows(rowNamed(`${RING}, Working, Message not sent`))).toBe(true);
	});

	test("mark the row that the open one is under, when it has none", async () => {
		const application = await openLevels();

		await openSession(application, LAST);
		await application.press("role:link[Files and paths]");
		await application.wait(REST);
		expect(application.shows("text:Files and paths >> nth=1")).toBe(true);

		await application.press("id:foldStarted >> nth=2");
		await application.wait(REST);
		expect(application.shows(head("Port to Windows"))).toBe(true);
		expect(application.shows("role:button[/^Port to Windows, .*The open session is under it/]")).toBe(true);
	});

	test("end their turn with the button of the row, which stays until the pointer leaves the list", async () => {
		const application = await openLevels();
		const next = application.layout(row(NEXT))?.y;

		await application.hover(row(RING));
		await application.press("label:Stop this session");
		await application.wait(REST);
		expect(application.shows("text:2 waiting for you · 2 working")).toBe(true);
		expect(application.shows(rowNamed(`${RING}, Finished`))).toBe(true);
		expect(application.layout(row(NEXT))?.y).toBe(next);

		await application.hover("id:composer");
		await application.wait(REST);
		expect(application.shows(row(RING))).toBe(false);
	});

	test("have a row in a search that finds them and the one above, also after they ended", async () => {
		const application = await openLevels();

		await application.type("label:Search sessions", "Jade");
		expect(application.shows(rowNamed(`${FINISHED}, Finished`))).toBe(true);
	});

	test("are found by the search, also the finished ones, and stand on their own without the other", async () => {
		const application = await openLevels();

		await application.type("label:Search sessions", "Notifications");
		expect(application.shows("role:button[/^T-0030 Notifications, Active/]")).toBe(true);
		expect(application.count(ROW)).toBe(0);
	});
});

describe("the keyboard in the list", () => {
	const PERMISSION = "T-0186 A permission shows what it approves";

	/** Whether that session is open, whose title is then in the header and in its row. */
	const isOpen = (application: App, title: string) => application.count(`text:${title}`) === 2;

	/** Brings the keyboard from the search to the row of the open session. */
	const enter = async (application: App) => {
		await application.press("label:Search sessions");
		await press(application, "down");
	};

	test("goes through the rows, and back to the session with the left arrow", async () => {
		const application = await openLevels();

		await openSession(application, ROUND);
		await enter(application);
		await press(application, "down", "enter");
		await application.wait(REST);
		expect(isOpen(application, PERMISSION)).toBe(true);

		await enter(application);
		await press(application, "left", "enter");
		await application.wait(REST);
		expect(isOpen(application, ROUND)).toBe(true);
	});

	test("folds with the left arrow, unfolds with the right one, and goes past what is folded", async () => {
		const application = await openLevels();
		const count = application.count(ROW);

		await openSession(application, ROUND);
		await enter(application);
		await press(application, "left");
		expect(application.count(ROW)).toBe(count - 5);

		await press(application, "right");
		expect(application.count(ROW)).toBe(count);

		await press(application, "left", "down", "enter");
		await application.wait(REST);
		expect(isOpen(application, "Release 0.6")).toBe(true);
	});

	test("goes to the button that ends a turn with the right arrow", async () => {
		const application = await openLevels();

		await openSession(application, ROUND);
		await enter(application);
		await press(application, "down", "down", "down", "right", "enter");
		await application.wait(REST);
		expect(application.shows("text:2 waiting for you · 2 working")).toBe(true);

		// The keyboard is on the row again, which stays for it.
		await press(application, "enter");
		await application.wait(REST);
		expect(isOpen(application, RING)).toBe(true);
	});

	test("stays on the session when its rows fold while it is on one", async () => {
		const application = await openLevels();

		await openSession(application, PERMISSION);
		await enter(application);
		await application.press("id:foldStarted >> nth=0");
		await application.wait(REST);
		await press(application, "enter");
		await application.wait(REST);
		expect(isOpen(application, ROUND)).toBe(true);
	});
});

describe("a session that waits for those that it started", () => {
	test("says so, and stops all of them", async () => {
		const application = await openLevels();

		await openSession(application, "Port to Windows");
		expect(application.shows("id:restLine >> text:Pi continues when a session reports")).toBe(true);

		await application.press("role:button[Stop all 7]");
		await application.wait(REST);
		expect(application.shows("id:restLine")).toBe(false);
		expect(application.shows("role:button[/^Port to Windows, Active, /]")).toBe(true);
	});

	test("has a button beside its own while it works, which stops all, and its own stops it alone", async () => {
		const application = await openLevels();

		await openSession(application, ROUND);
		await application.press("label:Stop");
		await application.wait(REST);
		expect(application.shows("role:button[Stop all 5]")).toBe(true);
		expect(application.shows("text:2 waiting for you · 3 working")).toBe(true);
	});

	test("stops with all of them with the button beside its own", async () => {
		const application = await openLevels();

		await openSession(application, ROUND);
		await application.press("id:stopAll >> nth=0");
		await application.wait(REST);
		expect(application.shows("id:restLine")).toBe(false);
		expect(application.shows(`role:button[/^${ROUND}, Active, /]`)).toBe(true);
	});

	test("speaks Portuguese", async () => {
		const application = await openLevels({ locale: "pt-BR" });

		await openSession(application, "Release 0.6");
		expect(application.shows("text:Pi continua quando uma sessão relatar")).toBe(true);
		expect(application.shows("role:button[Parar todas as 2]")).toBe(true);
	});
});

describe("the way in the header", () => {
	test("has every session that the open one comes from, and goes back to each", async () => {
		const application = await openLevels({ width: 1800 });

		await openSession(application, LAST);
		await application.press("role:link[Port to Windows]");
		await application.wait(REST);
		expect(application.shows("id:restLine")).toBe(true);
		expect(application.count("role:link[Port to Windows]")).toBe(0);
	});

	test("leads down again with the step forward", async () => {
		const application = await openLevels({ width: 1800 });

		await openSession(application, "Port to Windows");
		await openSession(application, LAST);
		await application.press("role:link[Port to Windows]");
		await application.wait(REST);
		await press(application, "mod+]");
		await application.wait(REST);
		expect(application.shows("id:request")).toBe(true);
	});

	test("folds in the middle in a small window, with all of it in reach", async () => {
		const application = await openLevels({ width: 720, height: 480 });

		await openSession(application, LAST);
		await application.press("label:Show the rest of the path");
		await application.wait(REST);
		await application.press("role:menuitem[Port to Windows]");
		await application.wait(REST);
		expect(application.shows("id:restLine")).toBe(true);
	});
});

describe("a session that others woke too often", () => {
	const TIMES = "Paused: sessions woke this agent 50 times in a row without a message from you.";
	const wake = (application: App) =>
		application.host.send("wakeTooOften", { session: "five-other", by: "five-under-other" });

	test("says why at the composer, and goes on with a press", async () => {
		const application = await openLevels();

		await wake(application);
		await openSession(application, "Sockets");
		expect(application.shows(`id:queueHead >> text:${TIMES}`)).toBe(true);
		expect(application.shows("id:queueReports >> text:Report from Named pipes")).toBe(true);

		await application.press("role:button[Continue]");
		await application.wait(REST);
		expect(application.shows("id:queueHead")).toBe(false);
		expect(application.shows("role:button[Report from Named pipes]")).toBe(true);
	});

	test("waits for the person in the list, with the reason", async () => {
		const application = await openLevels();

		await wake(application);
		await application.wait(REST);
		expect(application.shows("text:2 waiting for you · 5 working")).toBe(true);
		expect(
			application.shows(
				rowNamed("Sockets, Waiting for you, Paused: sessions woke it too often without you, 1 under it"),
			),
		).toBe(true);
	});

	test("has nothing to stop while it is the only one that did not end", async () => {
		const application = await openLevels();

		await application.host.send("endTurn", "two-2");
		await application.host.send("wakeTooOften", { session: "two-2", by: "two-1", wakes: 1 });
		await openSession(application, "Documentation of the settings");
		expect(application.shows("id:restLine")).toBe(true);
		expect(application.count("id:restLine >> role:button[/^Stop/]")).toBe(0);

		await openSession(application, "Pictures for the pages");
		expect(application.shows("text:Paused: a session woke this agent without a message from you.")).toBe(true);
	});

	test("says the reason in Portuguese", async () => {
		const application = await openLevels({ locale: "pt-BR" });

		await wake(application);
		await openSession(application, "Sockets");
		expect(
			application.shows("text:Em pausa: sessões acordaram este agente 50 vezes seguidas sem uma mensagem sua."),
		).toBe(true);
	});
});
