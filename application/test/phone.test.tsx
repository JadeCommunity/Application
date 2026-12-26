import type { App } from "nsh/test";

import { expect, open, test } from "nsh/test";

// Without a simulator, NSH draws the two columns of iOS over each other, because only UIKit shows one of them at a time.
// Those of Android are its own.
const PHONE = { platform: "android", width: 393, height: 852, safeArea: { top: 59, bottom: 34 } } as const;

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

	expect(rest).toBeLessThan(PHONE.height - PHONE.safeArea.bottom);

	await application.setKeyboardHeight(336);
	expect(bottomOf("id:composer")).toBeLessThan(PHONE.height - 336);
	expect(bottomOf(answer)).toBeLessThan(application.layout("id:composer")?.y ?? 0);

	await application.setKeyboardHeight(0);
	expect(bottomOf("id:composer")).toBe(rest);
});

test("gives a request and the queue the width of the composer", async () => {
	const application = await open("./sessions/queues.tsx", PHONE);

	const widthOf = (selector: string) => {
		const { x, width } = application.layout(selector) ?? {};

		return { x, width };
	};

	await application.press("text:A request over the queue >> nth=0");

	const composer = widthOf("id:composer");

	expect(composer.width).toBe(PHONE.width - 32);
	expect(widthOf("id:attachment")).toEqual(composer);
	expect(widthOf("id:queue")).toEqual(composer);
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

test("lists the views in a sheet, and goes to one and back", async () => {
	const application = await open("./sessions/levels.tsx", PHONE);

	const showsSessions = () => application.shows("T-0195 The queue in the composer");

	await application.press("text:Round 6 of Jade >> nth=0");
	await application.press("Show the panel");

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
	await application.press("Hide the panel");
	expect(showsSessions()).toBe(false);
	expect(showsConversation(application)).toBe(true);

	// It starts at the list again.
	await application.press("Show the panel");
	expect(application.shows("Views")).toBe(true);
	expect(showsSessions()).toBe(false);
});
