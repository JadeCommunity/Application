import type { Ask } from "jade-client";
import type { App } from "nsh/test";

import { describe, expect, open, test } from "nsh/test";

import { WORST } from "./sessions/worst-requests";

// Without a simulator, NSH draws the two columns of iOS over each other, because only UIKit shows one of them at a time.
// Those of Android are its own.
const PHONE = { platform: "android", width: 393, height: 852, safeArea: { top: 59, bottom: 34 } } as const;

/** A request takes answers after this time in its place, and a page is in its own. */
const REST = 1000;

/** The session in front, by the text of its composer, which the list has not. */
const showsConversation = (application: App) => application.shows("id:composer");

test("starts at the list, and goes to a session and back", async () => {
	const application = await open("../src/samples.tsx", PHONE);

	expect(application.shows("Waiting for you")).toBe(true);
	expect(showsConversation(application)).toBe(false);

	await application.press("Update the threat model");
	expect(application.shows("Name the new repositories in the threat model.")).toBe(true);
	expect(showsConversation(application)).toBe(true);
	expect(application.shows("Waiting for you")).toBe(false);

	await application.back();
	expect(application.shows("Waiting for you")).toBe(true);
	expect(showsConversation(application)).toBe(false);

	// The same session opens again from its row, though it never closed.
	await application.press("text:Update the threat model >> nth=0");
	expect(showsConversation(application)).toBe(true);
});

test("brings the keyboard only for a new session or a press of the person", async () => {
	const application = await open("../src/samples.tsx", PHONE);

	/** What a key writes, which goes to the composer once that has the keyboard. */
	const write = async () => {
		await application.keyboard.press("k");

		return application.value("Prompt");
	};

	await application.press("Draw the shell on NSH");
	expect(await write()).toBe("");

	// A card that has just come takes no answer yet.
	await application.wait(1000);
	await application.press("Allow");
	expect(await write()).toBe("");

	await application.back();
	await application.press("New session");
	expect(await write()).toBe("k");
});

test("keeps the composer and the end of the transcript over the keyboard", async () => {
	const application = await open("../src/samples.tsx", PHONE);

	const bottomOf = (selector: string) => {
		const { y = Number.NaN, height = Number.NaN } = application.layout(selector) ?? {};

		return y + height;
	};

	const answer = "Name the new repositories in the threat model.";

	await application.press("Update the threat model");

	const rest = bottomOf("id:composer");

	// As high over the lower edge as the toolbars of iOS.
	expect(rest).toBe(PHONE.height - PHONE.safeArea.bottom + 6);

	await application.setKeyboardHeight(336);
	expect(bottomOf("id:composer")).toBeLessThan(PHONE.height - 336);
	expect(bottomOf(answer)).toBeLessThan(application.layout("id:composer")?.y ?? 0);

	await application.setKeyboardHeight(0);
	expect(bottomOf("id:composer")).toBe(rest);
});

test("gives a request the width of the composer, and has the queue come out from behind that", async () => {
	const application = await open("./sessions/queues.tsx", PHONE);

	const widthOf = (selector: string) => {
		const { x, width } = application.layout(selector) ?? {};

		return { x, width };
	};

	await application.press("text:A request over the queue >> nth=0");

	const composer = widthOf("id:composer");

	expect(composer.width).toBe(PHONE.width - 16);
	expect(widthOf("id:attachment")).toEqual(composer);
	expect(widthOf("id:queue")).toEqual({ x: (composer.x ?? 0) + 6, width: (composer.width ?? 0) - 12 });

	const [request, queue, field] = ["id:attachment", "id:queue", "id:composer"].map((part) => application.layout(part));

	expect(queue?.y).toBe((request?.y ?? 0) + (request?.height ?? 0) + 8);
	expect(field?.y).toBe((queue?.y ?? 0) + (queue?.height ?? 0) - 28);
});

test("gives each answer the room of a finger, and keeps what allows for good apart from what allows once", async () => {
	const application = await open("../src/samples.tsx", PHONE);

	await application.press("Draw the shell on NSH");

	const [allow, reject, always] = ["Allow", "Reject", "Always allow"].map((answer) => {
		const {
			x = 0,
			y = 0,
			width = 0,
			height = 0,
		} = application.layout(`id:requestAnswers >> role:button[${answer}]`) ?? {};

		return { x, top: y, right: x + width, bottom: y + height };
	});

	for (const answer of [allow, reject, always]) expect(answer.bottom - answer.top).toBeGreaterThanOrEqual(44);

	expect(reject.top).toBe(allow.top);
	expect(reject.x - allow.right).toBeGreaterThanOrEqual(12);
	expect(always.top - allow.bottom).toBeGreaterThanOrEqual(12);
});

test("has the composer in one line without the focus, and as a card with it", async () => {
	const application = await open("../src/samples.tsx", PHONE);
	const height = () => application.layout("id:composer")?.height;

	await application.press("Update the threat model");
	expect(height()).toBe(56);

	// The keyboard says that it moves, and the form goes with it.
	await application.press("Prompt");
	await application.setKeyboardHeight(336);
	expect(height()).toBe(100);

	await application.type("Prompt", "First\nSecond\nThird");
	expect(height()).toBe(144);

	// Another field takes the focus, and the draft shows its first line when the person comes back.
	await application.setKeyboardHeight(0);
	await application.back();
	await application.press("Search sessions");
	await application.press("text:Update the threat model >> nth=0");
	expect(height()).toBe(56);

	const shown = application.texts("id:composer").join(" ");

	expect([shown.includes("First"), shown.includes("Second")]).toEqual([true, false]);
});

test("stops the agent with the round button, and sends to the queue once something is written", async () => {
	const application = await open("./sessions/queues.tsx", PHONE);

	await application.press("text:No message >> nth=0");
	expect(application.shows("label:Stop")).toBe(true);
	expect(application.shows("label:Send when the agent is done")).toBe(false);

	await application.type("Prompt", "And then the tests");
	expect(application.shows("label:Stop")).toBe(true);

	await application.press("Send when the agent is done");
	expect(application.value("Prompt")).toBe("");
	expect(application.shows("And then the tests")).toBe(true);
	expect(application.shows("label:Send when the agent is done")).toBe(false);
});

test("says what each permission mode does on a page of the sheet, and goes back with a choice", async () => {
	const application = await open("../src/samples.tsx", PHONE);

	await application.press("Update the threat model");

	// Without the focus the composer is one line, where the shield alone stands for all of it.
	await application.press("id:agentPicker >> nth=1");
	expect(application.shows("Asks before it edits a file or runs a command.")).toBe(true);

	await application.press("id:modes");
	await application.press("text:Bypass permissions");
	expect(application.shows("text:Plans and changes nothing.")).toBe(false);
	expect(
		application.shows(
			"label:Model, effort and permission mode: Opus 5.5, High, Bypass permissions, The agent never asks you.",
		),
	).toBe(true);
});

test("takes a model with its effort by a tap on its line, and with another one by a finger that slides over it", async () => {
	const application = await open("./sessions/few-models.tsx", PHONE);
	const shows = (names: string) => application.shows(`label:Model, effort and permission mode: ${names}`);

	await application.press("New session");
	await application.press("id:agentPicker >> nth=0");
	await application.press("text:Sonnet 5.5");
	expect(shows("Sonnet 5.5, High, Ask")).toBe(true);

	await application.drag("label:Opus 5.5, High", { x: -60, y: 0 });
	expect(shows("Opus 5.5, Low, Ask")).toBe(true);

	// A finger that goes up or down scrolls, and takes nothing.
	await application.drag("label:Sonnet 5.5, High", { x: 20, y: -60 });
	expect(shows("Opus 5.5, Low, Ask")).toBe(true);

	await application.drag("id:levelSlider", { x: 300, y: 0 });
	expect(shows("Opus 5.5, Max, Ask")).toBe(true);

	// The models of another agent are under its heading, and come in sight as it opens.
	await application.press("id:group-pi");
	await application.press("text:GPT-5.5");
	expect(shows("GPT-5.5, Medium")).toBe(true);
});

test("has the composer of a new session at the bottom, with its project over it", async () => {
	const application = await open("../src/samples.tsx", PHONE);

	await application.press("New session");
	await application.setKeyboardHeight(0);

	const composer = application.layout("id:composer");
	const project = application.layout("id:projectPicker");

	expect((composer?.y ?? 0) + (composer?.height ?? 0)).toBe(PHONE.height - PHONE.safeArea.bottom + 6);
	expect((project?.y ?? 0) + (project?.height ?? 0)).toBeLessThan(composer?.y ?? 0);
});

test("starts a line with Return, because the keyboard has no other key for it", async () => {
	const application = await open("../src/samples.tsx", PHONE);

	await application.press("Update the threat model");
	await application.type("Prompt", "First");
	await application.keyboard.press("enter");
	await application.type("Prompt", "Second");
	expect(application.value("Prompt")).toBe("First\nSecond");

	await application.press("Send");
	expect(application.value("Prompt")).toBe("");
});

test("leaves the keyboard away while no agent can start, because it would cover what helps", async () => {
	const application = await open("./sessions/without-agents.tsx", PHONE);

	// The first screen of a new person says what a session is, and has the button that starts one.
	expect(application.shows("No sessions yet")).toBe(true);
	await application.press("id:emptyState >> New session");

	await application.keyboard.press("k");
	expect([application.shows("id:noAgent"), application.value("Prompt")]).toEqual([true, ""]);

	await application.press("Look for agents again");
	await application.waitFor("id:noAgent", { state: "gone" });
	await application.keyboard.press("k");
	expect(application.value("Prompt")).toBe("k");
});

test("says of a session what those under it do, also while their rows are folded", async () => {
	const application = await open("./sessions/levels.tsx", PHONE);

	expect(application.count("label:/^Round 6 of Jade, Working, 2 waiting for you · 3 working/")).toBe(1);
});

describe("the title of a session", () => {
	const TITLE = "T-0182 Ring as a button, and the line of the sidebar";
	const openList = () => open("./sessions/levels.tsx", PHONE);

	test("goes on in a second line in the list, where a phone has no tooltip", async () => {
		const application = await openList();
		const heightOf = (title: string) => application.layout(`id:startedRow >> text:${title}`)?.height ?? 0;

		expect(heightOf(TITLE)).toBe(2 * heightOf("T-0195 The queue in the composer"));
	});

	test("leaves the way back and the two buttons of the header their room", async () => {
		const application = await openList();

		await application.press(`text:${TITLE} >> nth=0`);

		const { width = PHONE.width } = application.layout("id:titleMenu") ?? {};

		expect(width).toBeLessThanOrEqual(PHONE.width - 205);
	});
});

describe("the largest text of the system", () => {
	const LARGEST = { ...PHONE, fontScale: 3.1 };

	/** Where the views that `selector` finds begin and end, from the top. */
	const places = (application: App, selector: string) =>
		Array.from({ length: application.count(selector) }, (_, index) => {
			const { x = 0, y = 0, width = 0, height = 0 } = application.layout(`${selector} >> nth=${index}`) ?? {};

			return { top: y, bottom: y + height, right: x + width };
		});

	test("keeps the lines of the list apart, with the age under the title", async () => {
		const application = await open("./sessions/levels.tsx", LARGEST);
		const rows = places(application, "id:startedRow");

		for (const [index, { top }] of rows.entries())
			if (index > 0) expect(top).toBeGreaterThanOrEqual(rows[index - 1].bottom);

		const [title] = places(application, "text:T-0186 A permission shows what it approves");
		const [age] = places(application, "id:startedRow >> text:6m");

		expect(age.top).toBeGreaterThanOrEqual(title.bottom);
	});

	test("keeps the steps of an open run apart", async () => {
		const application = await open("../src/samples.tsx", LARGEST);

		await application.press("text:Run plugins in JavaScript >> nth=0");
		await application.press("id:runLine >> nth=0");
		await application.wait(REST);

		const lines = [...places(application, "id:runLine").slice(0, 1), ...places(application, "id:step")];

		expect(lines.length).toBeGreaterThan(2);

		// A line of 20 points is 62 high in this size.
		for (const { top, bottom } of lines) expect(bottom - top).toBeGreaterThanOrEqual(60);

		for (const [index, { top }] of lines.entries())
			if (index > 0) expect(top).toBeGreaterThanOrEqual(lines[index - 1].bottom);
	});

	test("puts the button of a paused queue under what it says", async () => {
		const application = await open("./sessions/queues.tsx", LARGEST);

		await application.press("text:Stopped by the person >> nth=0");
		await application.wait(REST);

		const [text] = places(application, "id:queueHead >> text:/^Queue paused/");
		const [button] = places(application, "id:queueHead >> text:Continue");

		expect(button.top).toBeGreaterThanOrEqual(text.bottom);
	});

	test("shows more of what a request allows than the answers take, and no answer in two lines", async () => {
		const application = await open("../src/samples.tsx", LARGEST);

		await application.press("Draw the shell on NSH");
		await application.wait(REST);

		const [body] = places(application, "id:requestBody");
		const [answers] = places(application, "id:requestFoot");
		const [reject] = places(application, "id:request >> text:Reject");

		expect(body.bottom - body.top).toBeGreaterThan(answers.bottom - answers.top);
		expect(reject.bottom - reject.top).toBeLessThanOrEqual(40);
		expect(reject.right).toBeLessThanOrEqual(PHONE.width);
	});
});

describe("the images of a message", () => {
	const openFirst = async () => {
		const application = await open("./sessions/images.tsx", PHONE);

		await application.press("text:Compare the pictures >> nth=0");
		await application.press("label:Image 1 of 4");

		return application;
	};

	test("open as pages over the session, with the ones beside it at hand", async () => {
		const application = await openFirst();

		const { x = -1, width = 0 } = application.layout("id:largeImage >> nth=0") ?? {};

		expect(x >= 0 && x + width <= PHONE.width).toBe(true);
		expect(application.count("id:largeImage")).toBe(2);

		await application.back();
		expect(application.shows("id:largeImage")).toBe(false);
		expect(showsConversation(application)).toBe(true);
	});

	test("show alone after a press, and with the buttons after another one", async () => {
		const application = await openFirst();
		const showsButtons = () => application.shows("label:Share");

		expect(showsButtons()).toBe(true);

		// A press waits for a second one before it does something, and a busy machine is late with that.
		for (const isShown of [false, true]) {
			await application.press("id:largeImage >> nth=0");
			await application.waitUntil(() => showsButtons() === isShown);
		}
	});

	test("go to the clipboard, and to what the phone does with them", async () => {
		const application = await openFirst();

		await application.press("label:Copy");
		await application.press("label:Share");
		expect(application.texts("id:calls").join("")).toContain(
			"copy Chart.png, read Chart.png, save Chart.png as Image 1",
		);
	});
});

test("lists the views in a sheet, and goes to one and back", async () => {
	const application = await open("./sessions/levels.tsx", PHONE);

	const showsSessions = () => application.shows("T-0195 The queue in the composer");

	await application.press("text:Round 6 of Jade >> nth=0");
	await application.press("Show the views");

	// The list also shows for one view alone, and says who waits before it opens.
	expect(application.shows("Views")).toBe(true);
	expect(application.shows("2 waiting for you · 3 working")).toBe(true);
	expect(showsSessions()).toBe(false);

	await application.press("text:Sessions");
	expect(showsSessions()).toBe(true);

	await application.back();
	expect(showsSessions()).toBe(false);
	expect(application.shows("Views")).toBe(true);

	await application.press("text:Sessions");
	await application.press("Close");
	expect(showsSessions()).toBe(false);
	expect(showsConversation(application)).toBe(true);

	// It starts at the list again.
	await application.press("Show the views");
	expect(application.shows("Views")).toBe(true);
	expect(showsSessions()).toBe(false);
});

describe("the sessions of a session in the sheet", () => {
	const PANEL = "id:startedPanel";

	const edges = (application: App, selector: string) => {
		const { y = Number.NaN, height = Number.NaN } = application.layout(selector) ?? {};

		return { top: y, bottom: y + height };
	};

	const openSessions = async (title: string, height: number = PHONE.height) => {
		const application = await open("./sessions/levels.tsx", { ...PHONE, height });

		await application.press(`text:${title} >> nth=0`);
		await application.press("Show the views");
		await application.press("text:Sessions");
		await application.wait(REST);

		return application;
	};

	test("scroll as one page, with the request and the costs", async () => {
		const application = await openSessions("Round 6 of Jade", 667);
		const parts = ["id:request", "text:T-0195 The queue in the composer", "id:startedCosts"];
		const tops = () => parts.map((part) => edges(application, `${PANEL} >> ${part}`).top);
		const before = tops();

		await application.scroll(`${PANEL} >> text:T-0186 A permission shows what it approves`, 100);
		await application.wait(REST);

		const moved = tops().map((top, index) => Math.round(before[index] - top));

		expect(moved[0]).toBeGreaterThan(0);
		expect(moved).toEqual(parts.map(() => moved[0]));
	});

	for (const [name, request] of Object.entries(WORST))
		test(`show the end of what a request allows with its answers: ${name}`, async () => {
			const application = await openSessions("Documentation of the settings");

			await application.host.send("ask", { session: "two-2", request: request satisfies Ask });
			await application.wait(REST);

			const [page, body, foot, card] = [PANEL, "id:requestBody", "id:requestFoot", "id:request"].map((part) =>
				edges(application, part === PANEL ? part : `${PANEL} >> ${part}`),
			);

			// Nothing of it is out of sight in the card, and no more than half of the page is between its end and the last answer.
			expect(application.shows(`${PANEL} >> id:requestGoesOn`)).toBe(false);
			expect(application.shows(`${PANEL} >> id:requestOutOfSight`)).toBe(false);
			expect(body.bottom - body.top).toBeGreaterThanOrEqual(
				edges(application, `${PANEL} >> id:requestCommand`).bottom - body.top,
			);

			expect(foot.top).toBeGreaterThan(body.bottom);
			expect(foot.bottom).toBeLessThan(card.bottom);
			expect(foot.bottom - body.bottom).toBeLessThan((page.bottom - page.top) / 2 + 20);
		});
});
