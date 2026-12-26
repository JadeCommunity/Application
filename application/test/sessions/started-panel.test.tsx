import type { Ask } from "jade-client";
import type { App, OpenOptions } from "nsh/test";

import { describe, expect, open, test } from "nsh/test";

import { permission, WORST } from "./worst-requests";

const WINDOW = { platform: "macos", width: 1200, height: 780 } as const;

/** A request takes answers after this time in its place, and a panel is in its own. */
const REST = 1000;

const ROUND = "Round 6 of Jade";
const ITEM = "id:startedItem";
const PANEL = "id:startedPanel";

/** The application with that session open, and its panel. */
async function openPanel(title: string, options?: OpenOptions): Promise<App> {
	const application = await open("./levels.tsx", { ...WINDOW, clock: {}, ...options });

	await application.press(`text:${title} >> nth=0`);
	await application.keyboard.press("mod+alt+b");
	await application.wait(REST);

	return application;
}

/** The title of the open session is the last part of the path in the header. */
const isOpen = (application: App, title: string) =>
	application.count(`text:${title}`) - application.count(`${PANEL} >> text:${title}`) >= 2;

describe("the panel of the sessions that one started", () => {
	test("has what each one does, for how long and at what cost", async () => {
		const application = await openPanel(ROUND);
		const label = "T-0175 Less code in Application, Working, cargo gc clippy --workspace, 21m, $26.69";

		expect(application.shows(`${PANEL} >> role:button[${label}]`)).toBe(true);
		expect(application.shows("id:startedCosts >> text:8 sessions that it started")).toBe(true);
		expect(application.shows("id:startedCosts >> text:$343.07")).toBe(true);
	});

	test("tells one that the person stopped from those that finished", async () => {
		const application = await openPanel(ROUND);

		expect(application.shows(`${PANEL} >> role:button[/^T-0173 .*, Pi was stopped before it finished./]`)).toBe(true);
		expect(application.shows(`${ITEM} >> text:T-0030 Notifications`)).toBe(false);
		await application.press("id:finishedStarted");
		expect(application.shows(`${ITEM} >> text:T-0030 Notifications`)).toBe(true);
	});

	test("shows the finished ones at once when there are no others, until the person folds them", async () => {
		const application = await openPanel("Documentation of the settings");

		await application.host.send("endTurn", "two-2");
		await application.wait(REST);
		expect(application.shows(`${ITEM} >> text:Pictures for the pages`)).toBe(true);

		await application.press("id:finishedStarted");
		expect(application.count(ITEM)).toBe(0);
	});

	test("opens one in the place of the open one, with its own sessions, down to one that has none", async () => {
		const application = await openPanel("Release 0.6");

		await application.press(`${ITEM} >> text:Checks on Linux`);
		await application.wait(REST);
		expect(isOpen(application, "Checks on Linux")).toBe(true);
		expect(application.count(ITEM)).toBe(1);

		await application.press(`${ITEM} >> text:A test that fails sometimes`);
		await application.wait(REST);
		expect(application.shows(`${PANEL} >> text:This session started no others.`)).toBe(true);

		await application.press("role:link[Release 0.6]");
		await application.wait(REST);
		expect(application.count(ITEM)).toBe(2);
	});

	test("is not there for a session that has nothing to do with others", async () => {
		const application = await openPanel("Write the threat model");

		expect(application.shows(PANEL)).toBe(false);
		expect(application.count("label:Show the panel")).toBe(0);
	});

	test("names the one that a session further down is under", async () => {
		const application = await openPanel("Release 0.6");

		expect(application.shows(`${ITEM} >> text:Under Checks on Linux`)).toBe(true);
		expect(application.shows("id:request")).toBe(false);
	});

	test("ends the turn of one with its button", async () => {
		const application = await openPanel(ROUND);

		await application.hover(`${ITEM} >> text:T-0175 Less code in Application`);
		await application.press(`${PANEL} >> label:Stop this session`);
		await application.wait(REST);
		expect(application.shows("text:2 waiting for you · 2 working")).toBe(true);
	});

	test("speaks Portuguese", async () => {
		const application = await openPanel(ROUND, { locale: "pt-BR" });

		expect(application.shows("id:startedCosts >> text:8 sessões que ela iniciou")).toBe(true);
	});
});

describe("an answer from the panel", () => {
	const ALLOW = `${PANEL} >> role:button[Allow]`;

	test("allows what a session asks, and the next request takes its place", async () => {
		const application = await openPanel(ROUND);

		await application.press(ALLOW);
		await application.wait(REST);
		expect(application.shows("text:1 waiting for you · 4 working")).toBe(true);
		expect(application.shows(`${PANEL} >> text:Should the sidebar stay open on a narrow window?`)).toBe(true);
	});

	test("takes no press that was meant for what stood there before", async () => {
		const application = await openPanel(ROUND);
		const early = (selector: string) =>
			application.touch([{ id: 1, actions: [{ type: "down", target: selector }, { type: "up" }] }]);

		await application.host.send("ask", { session: "permission", request: WORST["a command alone"] });
		await application.press(ALLOW);

		// The second request is in the place of the first one now.
		await expect(application.press(ALLOW)).rejects.toThrow("is covered");
		await early(`${PANEL} >> id:request`);
		await application.wait(REST);
		expect(application.shows("text:2 waiting for you · 3 working")).toBe(true);

		await application.press(ALLOW);
		await application.wait(REST);
		expect(application.shows("text:1 waiting for you · 4 working")).toBe(true);
	});

	test("takes an answer while another session goes on changing", async () => {
		const application = await openPanel(ROUND);

		await application.press(ALLOW);

		// As with an agent that writes, a change comes before the next request is in its place for long enough.
		for (const identifier of ["1", "2", "3", "4", "5", "6"]) {
			await application.wait(200);
			await application.host.send("ask", { session: "two-2", request: permission({ identifier }) });
		}

		await application.press(`${PANEL} >> text:Close it`);
		await application.wait(REST);
		expect(application.shows(`${PANEL} >> id:request`)).toBe(false);
	});

	test("opens the request of another one with a press", async () => {
		const application = await openPanel(ROUND);

		await application.press(`${PANEL} >> role:button[Answer]`);
		await application.wait(REST);
		await application.press(`${PANEL} >> text:Close it`);
		await application.wait(REST);
		expect(application.shows("text:1 waiting for you · 4 working")).toBe(true);
		expect(application.shows(ALLOW)).toBe(true);
	});

	test("gives the keyboard to the next session that asks", async () => {
		const application = await openPanel(ROUND);

		// From the composer through its buttons, the tab and the line of the first session, to what it asks.
		for (let index = 0; index < 8; index += 1) await application.keyboard.press("tab");

		await application.keyboard.press("enter");
		await application.wait(REST);
		expect(application.shows("text:1 waiting for you · 4 working")).toBe(true);

		await application.keyboard.press("enter");
		await application.wait(REST);
		expect(isOpen(application, "T-0169 Images in the composer and the conversation")).toBe(true);
	});
});

/** The frame of what a selector finds. */
function edges(application: App, selector: string) {
	const frame = application.layout(selector);

	if (frame === null) throw new Error(`${selector} does not show`);

	return { top: frame.y, bottom: frame.y + frame.height };
}

/**
 * What an agent asks never leaves the sight of the person while the panel takes an answer that allows it, in the narrowest
 * panel and however high the window is (D-0156, T-0202).
 */
describe("a request in the narrowest panel", () => {
	for (const [name, request] of Object.entries(WORST))
		test(`shows what it allows in every window: ${name}`, async () => {
			const application = await openPanel("Documentation of the settings", { width: 720, height: 480 });

			await application.host.send("ask", { session: "two-2", request: request satisfies Ask });
			await application.wait(REST);

			for (const height of [480, 560, 640, 780, 1000, 1240]) {
				await application.setViewport(720, height);
				await application.wait(REST);

				const card = edges(application, `${PANEL} >> id:request`);
				const isAllowed = application.enabled(`${PANEL} >> id:requestAnswers >> role:button >> nth=0`);

				expect({
					height,
					isInWindow: card.top >= 0 && card.bottom <= height,
					rejects: edges(application, `${PANEL} >> id:requestRejection`).bottom <= card.bottom,
					isWhy: application.shows(`${PANEL} >> id:requestOutOfSight`),
				}).toEqual({ height, isInWindow: true, rejects: true, isWhy: !isAllowed });

				if (!isAllowed) {
					expect({ height, isLow: height < 640 }).toEqual({ height, isLow: true });

					continue;
				}

				const [command, body] = [
					edges(application, `${PANEL} >> id:requestCommand`),
					edges(application, `${PANEL} >> id:requestBody`),
				];

				const [shown, all] = [
					Math.min(command.bottom, body.bottom) - Math.max(command.top, body.top),
					command.bottom - command.top,
				];

				// Three lines of a long command, and the start of the next one.
				expect({ height, isSeen: shown >= Math.min(all, 72) }).toEqual({ height, isSeen: true });
			}
		});
});
