import type { App } from "nsh/test";

import { describe, expect, open, test } from "nsh/test";

const WINDOW = { platform: "macos", width: 1200, height: 780, clock: {} } as const;

/** A tooltip is there after this, and would be again. */
const REST = 900;

const openQueue = async (title: string): Promise<App> => {
	const application = await open("./sessions/queues.tsx", WINDOW);

	await application.press(`text:${title} >> nth=0`);
	await application.wait(REST);

	return application;
};

const openDraft = async (): Promise<App> => {
	const application = await open("./sessions/drafts.tsx", WINDOW);

	await application.keyboard.press("mod+n");
	await application.type("label:Prompt", "Half");

	return application;
};

type Case = {
	/** Whose tooltip it is, and what changes while the pointer rests on that. */
	name: string;

	open: () => Promise<App>;

	/** What the pointer goes over, in order. The last one has the tooltip. */
	over: string[];
	says: string;

	change: (application: App) => Promise<void>;
	saysThen?: string;
};

const CASES: Case[] = [
	{
		name: "a session, as something about it changes",
		open: () => openQueue("One message"),
		over: ["text:Stopped by the person >> nth=0"],
		says: "Queue paused",
		change: (application) => application.host.send("leave", { session: "cancelled", message: "second" }),
	},
	{
		name: "the button of a session, as something about that changes",
		open: () => openQueue("One message"),
		over: ["text:Three messages >> nth=0", "label:Settle the session when the agent is done"],
		says: "Settle the session when the agent is done",
		change: (application) => application.host.send("leave", { session: "three", message: "second" }),
	},
	{
		name: "a draft, as the person writes on",
		open: openDraft,
		over: ["id:draftRow"],
		says: "Message not sent",
		change: (application) => application.keyboard.press("k"),
	},
	{
		name: "the button of a draft, as the person writes on",
		open: openDraft,
		over: ["id:draftRow", "label:Delete the draft"],
		says: "Delete the draft",
		change: (application) => application.keyboard.press("k"),
	},
	{
		name: "the button that sends, as the turn ends",
		open: async () => {
			const application = await openQueue("No message");
			await application.type("label:Prompt", "next");

			return application;
		},
		over: ["id:send"],
		says: "Send when the agent is done",
		change: (application) => application.host.send("endTurn", "none"),
		saysThen: "Send",
	},
	{
		name: "a button of a queued message, as the turn ends",
		open: () => openQueue("Three messages"),
		over: ["text:/^Then look at the errors/", "label:Stop the agent and send now"],
		says: "Stop the agent and send now",
		change: (application) => application.host.send("failTurn", "three"),
		saysThen: "Send now",
	},
	{
		name: "the button of an image that waits, as another one joins it",
		open: async () => {
			const application = await open("./sessions/images.tsx", WINDOW);
			await application.paste("label:Prompt", { uris: ["file:///Users/person/Desktop/Screenshot.png"] });

			return application;
		},
		over: ["id:draftImage", "label:/^Remove Screenshot/"],
		says: "Remove",
		change: (application) => application.paste("label:Prompt", { uris: ["file:///Users/person/Desktop/Chart.png"] }),
	},
	{
		name: "a picker, as its choice changes in another place",
		open: async () => {
			const application = await open("./sessions/controls.tsx", WINDOW);
			await application.press("text:Update the threat model");

			return application;
		},
		over: ["id:agentPicker"],
		says: "Model, effort and permission mode: Opus 5.5, High, Ask",
		change: (application) => application.host.send("choose", { option: "mode", value: "plan" }),
		saysThen: "Model, effort and permission mode: Opus 5.5, High, Plan",
	},
];

describe("the tooltip under a pointer that rests stays", () => {
	for (const { name, open: openIt, over, says, change, saysThen = says } of CASES)
		test(name, async () => {
			const application = await openIt();

			for (const selector of over) await application.hover(selector);

			await application.wait(REST);
			expect(application.count(`text:${says}`)).toBe(1);

			await change(application);
			await application.wait(REST);
			expect(application.count(`text:${saysThen}`)).toBe(1);
		});
});
