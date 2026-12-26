import type { App } from "nsh/test";

import { describe, expect, open, test } from "nsh/test";

const WINDOW = { platform: "macos", width: 1200, height: 780 } as const;
const PLUGINS = "T-0171 Effect, tsdown and less code in Plugins";
const REPORTS = "id:queueReports";
const ROW = "id:queuedPrompt";

/** The queue is in its place after this. */
const REST = 600;

async function openSession(title: string, locale?: string): Promise<App> {
	const application = await open("./started.tsx", { ...WINDOW, clock: {}, locale });

	await application.press(`text:${title} >> nth=0`);
	await application.wait(REST);

	return application;
}

describe("what another session wrote", () => {
	test("is a line for a report, which opens to the words of the session", async () => {
		const application = await openSession("Round 6");
		const line = "role:button[Report from T-0021 The queue in the host, 1 h 6 min, $14.41]";

		expect([application.count("id:report"), application.shows("text:/^The host now queues/")]).toEqual([4, false]);

		await application.press(line);
		expect(application.shows("text:/^The host now queues/")).toBe(true);

		// The facts say what the host told the agent in English.
		expect(application.shows("The line of the host about a report.")).toBe(false);

		await application.press(line);
		expect(application.shows("text:/^The host now queues/")).toBe(false);
	});

	test("stays open while another session shows, and opens the session that reported", async () => {
		const application = await openSession("Round 6");

		await application.press("role:button[/^Report from T-0021 The queue in the host/]");
		await application.press("role:button[Open the session]");
		expect(application.shows("id:report")).toBe(false);

		await application.press("text:Round 6 >> nth=0");
		await application.wait(REST);
		expect(application.shows("text:/^The host now queues/")).toBe(true);
	});

	test("says that a turn did not finish, and why once it is open", async () => {
		const application = await openSession("Round 6");
		const report = "Report from T-0171 Effect, tsdown and less code in Plugins";

		await application.press(`role:button[${report}, failed, 1 min 35 s]`);
		expect(application.shows("Pi stopped before it finished.")).toBe(true);

		await application.press(`role:button[${report}, stopped, 8 s]`);
		expect(application.shows("Pi was stopped before it finished.")).toBe(true);
	});

	test("has the words of an older host, which says nothing about the turn", async () => {
		const application = await openSession("Round 6");

		await application.press("role:button[Report from a deleted session]");
		expect(application.shows("The line of the host about a report.")).toBe(true);
	});

	test("has no way to a session that was deleted", async () => {
		const application = await openSession("Round 6");

		await application.press("role:button[Report from a deleted session]");
		expect(application.shows("It wrote nothing.")).toBe(true);
		expect(application.count("role:button[Open the session]")).toBe(0);
	});

	test("is a brief or a message under the name of its writer, which opens that session", async () => {
		const application = await openSession("Round 6");

		// Its turn ended, so it has no row until it is open.
		await application.press(`role:button[Report from ${PLUGINS}, stopped, 8 s]`);
		await application.press("role:button[Open the session]");
		await application.wait(REST);
		expect(application.count("id:sessionMessage")).toBe(2);
		expect(application.shows("role:button[Message from Round 6]")).toBe(true);

		await application.press("role:button[Brief from Round 6]");
		await application.wait(REST);
		expect(application.shows(`role:button[Message from ${PLUGINS}]`)).toBe(true);
	});

	test("speaks Portuguese", async () => {
		const application = await openSession("Round 6", "pt-BR");

		expect(application.shows("role:button[/^Relato de T-0021 The queue in the host, 1 h 6 min, US.*14,41$/]")).toBe(
			true,
		);
	});
});

describe("a step that started a session", () => {
	const step = (title: string) => `role:button[/^Start a session: ${title}/]`;

	test("opens that session, without what the tool told the agent", async () => {
		const application = await openSession("Round 6");

		await application.press(step("T-0021"));
		expect(application.shows("text:/^Started as the session/")).toBe(false);

		await application.press("role:button[Open the session]");
		await application.wait(REST);
		expect(application.shows("id:report")).toBe(false);
		expect(application.count("text:T-0021 The queue in the host")).toBeGreaterThan(0);
	});

	test("has the output of the tool when the session is gone", async () => {
		const application = await openSession("Round 6");

		await application.press(step("T-0099"));
		expect(application.shows("text:Started as the session gone.")).toBe(true);
		expect(application.count("role:button[Open the session]")).toBe(0);
	});
});

describe("the queue of a session with others", () => {
	test("has the reports on a line of their own, under the prompts", async () => {
		const application = await openSession("Reports and prompts wait");
		await application.press("id:queueToggle");

		const rows = application.layout(`${ROW} >> nth=1`);
		const line = application.layout(REPORTS);

		expect(application.shows(`${REPORTS} >> text:2 reports`)).toBe(true);
		expect(line?.y).toBeGreaterThanOrEqual((rows?.y ?? 0) + (rows?.height ?? 0));
	});

	test("lets nobody change or remove what an agent wrote", async () => {
		const application = await openSession("Reports and prompts wait");
		await application.press("id:queueToggle");

		const row = `label:/^${PLUGINS} wrote: Which of both do I take\\?\\. Queued, 2 of 2$/`;

		await application.hover(row);
		expect([application.count("label:Change"), application.count("label:Remove")]).toEqual([0, 0]);
		expect(application.count("label:Stop and send")).toBe(1);

		await application.press(row);
		await application.wait(REST);
		expect(application.shows("role:button[Brief from Round 6]")).toBe(true);
	});

	test("gives the reports to the agent as the turn ends, after the prompts", async () => {
		const application = await openSession("Only reports wait");

		expect(application.shows(`${REPORTS} >> text:Report from T-0021 The queue in the host`)).toBe(true);
		await application.host.send("endTurn", "reported");

		// It is there once at every moment.
		expect([application.count("id:report"), application.count(REPORTS)]).toEqual([1, 0]);
	});

	test("holds a report back while it is paused, and goes on with a press", async () => {
		const application = await openSession("Stopped, with a report");

		expect(application.shows("Queue paused: the agent did not finish.")).toBe(true);
		await application.press("role:button[Continue]");
		await application.wait(REST);
		expect([application.count("id:report"), application.count(REPORTS)]).toEqual([1, 0]);
	});
});
