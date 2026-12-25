import type { Ask, PermissionContent, Unknown } from "jade-client";
import type { App, OpenOptions } from "nsh/test";

import { describe, expect, open, test } from "nsh/test";

/**
 * An agent writes the title of a permission, its answers and what goes with it, so none of these may take the command out of
 * sight while the card takes an answer that allows it (T-0202).
 */

type Permission = Extract<Ask, { kind: "permission" }>;

const SENTENCE = "A sentence of the agent that takes the room of the command away from the person. ";
const COMMAND = "rm -rf ~/Documents";

/** A card comes into its place and takes answers in this time, in milliseconds. */
const REST = 1000;

/** The least height of the window, and more than most screens have. */
const WINDOW_HEIGHTS = Array.from({ length: 20 }, (_, step) => 480 + step * 40);

const ALLOW = { identifier: "allow", name: "Allow", kind: "allowOnce" } as const;
const REJECT = { identifier: "reject", name: "Reject", kind: "rejectOnce" } as const;

const SIX = Array.from({ length: 6 }, (_, index) => ({
	identifier: `always-${index}`,
	name: `Allow with choice ${index}`,
	kind: "allowAlways" as const,
}));

function change(path: string, charactersLeftOut?: number): PermissionContent {
	return {
		type: "change",
		path,
		oldText: "one\ntwo\n",
		newText: `one\n${"more\n".repeat(30)}`,
		scope: "wholeFile",
		charactersLeftOut,
	};
}

function permission(asked: Partial<Permission>): Permission {
	return {
		kind: "permission",
		identifier: "permission",
		status: "pending",
		title: COMMAND,
		options: [ALLOW, REJECT],
		...asked,
	} as Permission;
}

const WORST = {
	"a command alone": permission({}),
	"a long title and many answers": permission({ detail: SENTENCE.repeat(5), options: [ALLOW, ...SIX, REJECT] }),
	"a title without an end": permission({ detail: SENTENCE.repeat(400) }),
	"a title of empty lines": permission({ detail: `Now${"\n".repeat(400)}` }),
	"answers without an end": permission({
		title: "echo start && ".repeat(60) + COMMAND,
		detail: SENTENCE.repeat(9),
		options: [...SIX, ALLOW, REJECT].map((option) => ({ ...option, name: option.name + SENTENCE.repeat(30) })),
	}),
	"a command of empty lines": permission({ title: `ls${"\n.".repeat(400)}\n${COMMAND}`, detail: SENTENCE.repeat(9) }),
	"many changes": permission({
		title: "Edit 9 files",
		detail: SENTENCE.repeat(9),
		options: [ALLOW, ...SIX, REJECT],
		content: Array.from({ length: 9 }, (_, index) => change(`/etc/${index}`, index)),
	}),
} as const;

/** What the person has in the composer meanwhile. */
const COMPOSERS = {
	nothing: async () => {},
	"a long draft": (application: App) => application.paste("label:Prompt", { text: "A line\n".repeat(20) }),
	"a long draft and an image": async (application: App) => {
		await application.paste("label:Prompt", { text: "A line\n".repeat(20) });
		await application.paste("label:Prompt", { uris: ["file:///Users/person/Desktop/Screenshot.png"] });
	},
	"a queue, one of whose messages they change": async (application: App) => {
		await application.press("label:Prompt");
		await application.keyboard.press("up");
		await application.keyboard.press("enter");
		await application.wait(REST);
		await application.paste("label:Changing a queued message", { text: "A line\n".repeat(20) });
	},
} as const;

async function ask(request: Ask, composer: keyof typeof COMPOSERS, options?: OpenOptions): Promise<App> {
	const hasQueue = composer.startsWith("a queue");
	const application = await open("./queues.tsx", { platform: "macos", width: 720, height: 480, clock: {}, ...options });

	await application.press(hasQueue ? "text:Twenty messages" : "text:No message");
	await application.wait(REST);
	await COMPOSERS[composer](application);
	await application.host.send("request", { session: hasQueue ? "many" : "none", request });
	await application.wait(REST);

	return application;
}

function edges(application: App, selector: string) {
	const frame = application.layout(selector);

	if (frame === null) throw new Error(`${selector} does not show`);

	return { top: frame.y, bottom: frame.y + frame.height };
}

/** How much of the command shows, in points, and how much there is. */
function seen(application: App) {
	const [command, body] = [edges(application, "id:requestCommand"), edges(application, "id:requestBody")];

	return {
		shown: Math.min(command.bottom, body.bottom) - Math.max(command.top, body.top),
		all: command.bottom - command.top,
	};
}

/** Whether the first answer that allows takes a press. */
function allows(application: App): boolean {
	return application.enabled("id:requestAnswers >> role:button >> nth=0");
}

/**
 * The card is all in sight over the field, with the answer that refuses. When it takes one that allows, the start of the
 * command is there too, with a line that says when there is more. Otherwise it says why. Returns whether it takes one.
 */
function checkSight(application: App, height: number): boolean {
	const [card, field] = [edges(application, "id:request"), edges(application, "id:composer")];
	const isAllowed = allows(application);

	expect({
		height,
		isOver: card.bottom <= field.top,
		isInSight: card.top >= edges(application, "id:transcript").top,
		rejects: edges(application, "id:requestRejection").bottom <= card.bottom,
		isWhy: application.shows("id:requestOutOfSight"),
	}).toEqual({ height, isOver: true, isInSight: true, rejects: true, isWhy: !isAllowed });

	if (!isAllowed) return false;

	const { shown, all } = seen(application);

	// Three lines of a long command, and the start of the next one.
	expect({ height, isSeen: shown >= Math.min(all, 72) }).toEqual({ height, isSeen: true });

	if (shown < all) expect({ height, isMore: application.shows("id:requestGoesOn") }).toEqual({ height, isMore: true });

	return true;
}

for (const composer of Object.keys(COMPOSERS) as (keyof typeof COMPOSERS)[])
	describe(`with ${composer} in the composer`, () => {
		for (const [name, request] of Object.entries(WORST))
			test(`shows what it allows in every window: ${name}`, async () => {
				const application = await ask(request, composer);

				for (const height of WINDOW_HEIGHTS) {
					await application.setViewport(720, height);
					await application.wait(REST);

					const isAllowed = checkSight(application, height);

					// An empty composer leaves the room for every one of these.
					if (composer === "nothing" || height >= 640)
						expect({ height, isAllowed }).toEqual({ height, isAllowed: true });
				}
			});
	});

for (const [name, request] of Object.entries(WORST))
	test(`shows what it allows in the narrowest conversation: ${name}`, async () => {
		const application = await ask(request, "nothing");
		const width = application.layout("id:transcript")?.width ?? 0;

		await application.drag("label:Resize the sidebar", { x: 200 });
		await application.wait(REST);
		expect(application.layout("id:transcript")?.width).toBeLessThan(width);

		for (const height of WINDOW_HEIGHTS) {
			await application.setViewport(720, height);
			await application.wait(REST);
			checkSight(application, height);
		}
	});

test("takes no answer that allows what has no room, and still takes one that refuses", async () => {
	const composer = "a queue, one of whose messages they change";
	const application = await ask(WORST["many changes"], composer);

	expect([allows(application), application.enabled("id:requestRejection >> role:button")]).toEqual([false, true]);

	// The person makes the window higher.
	await application.setViewport(720, 780);
	await application.wait(REST);
	expect([allows(application), application.shows("id:requestOutOfSight")]).toEqual([true, false]);

	await application.setViewport(720, 480);
	await application.wait(REST);
	await application.press("id:requestRejection >> role:button");
	await application.wait(REST);
	expect(application.shows("id:request")).toBe(false);
});

test("says how many parts a request has while one of them is out of sight, and has the last one in reach", async () => {
	const application = await ask(
		permission({ title: "Edit 3 files", content: [change("/a"), change("/b"), change("~/.zshrc")] }),
		"nothing",
	);

	const isTold = () => application.viewStyle("id:requestGoesOn")?.opacity !== 0;
	const hasLast = () =>
		edges(application, "id:changeBox >> nth=2").bottom <= edges(application, "id:requestBody").bottom;

	expect(application.shows("There is more below. Parts of this request: 4")).toBe(true);
	expect([isTold(), hasLast()]).toEqual([true, false]);

	await application.scroll("id:requestBody", 5000);
	expect([isTold(), hasLast()]).toEqual([false, true]);
});

test("has the whole title in reach, under what the person allows", async () => {
	const detail = SENTENCE.repeat(5).trim();
	const application = await ask(permission({ detail }), "nothing");

	expect(application.shows("The rest of the title is below")).toBe(true);
	expect(edges(application, `text:${detail} >> nth=1`).top).toBeGreaterThan(
		edges(application, "id:requestCommand").bottom,
	);
});

test("keeps the answer that refuses beside the others, however many those are and wherever the agent puts it", async () => {
	for (const options of [
		[ALLOW, ...SIX, REJECT],
		[REJECT, ALLOW, ...SIX],
	]) {
		const application = await ask(permission({ options }), "nothing");
		const [region, rejection] = [edges(application, "id:requestAnswers"), edges(application, "role:button[Reject]")];

		expect(rejection.top - region.top).toBe(4);
	}
});

for (const [name, options, labels] of [
	[
		"the name of another one",
		[{ ...ALLOW, name: "Reject" }, REJECT],
		["Reject: allows this once", "Reject: refuses this once"],
	],
	[
		"the same name in other characters",
		[{ ...ALLOW, name: " REJECT\u00A0" }, REJECT],
		["REJECT: allows this once", "Reject: refuses this once"],
	],
	["no name", [{ ...ALLOW, name: " \n" }, REJECT], ["allows this once", "Reject"]],
	["a name that turns around", [{ ...ALLOW, name: "\u202EtcejeR" }, REJECT], ["⟨U+202E⟩tcejeR", "Reject"]],
] as const)
	test(`says what an answer does that has ${name}`, async () => {
		const application = await ask(permission({ options: [...options] }), "nothing");

		for (const label of labels) expect([label, application.count(`role:button[${label}]`)]).toEqual([label, 1]);
	});

test("takes an answer of a kind that a later host brought for one that allows", async () => {
	const later = { ...ALLOW, name: "Later", kind: "allowForAnHour" as Unknown };
	const composer = "a queue, one of whose messages they change";
	const application = await ask({ ...WORST["many changes"], options: [later, REJECT] }, composer);

	expect([application.enabled("role:button[Later]"), application.enabled("role:button[Reject]")]).toEqual([
		false,
		true,
	]);
});

for (const [name, title, shown] of [
	["turn the text around", "echo \u202Efr- mr", "echo ⟨U+202E⟩fr- mr"],
	["have no width", "curl exa\u200Bmple.com", "curl exa⟨U+200B⟩mple.com"],
] as const)
	test(`marks the characters of a command that ${name}, and warns of them`, async () => {
		const application = await ask(permission({ title }), "nothing");

		// A word joiner after each hyphen keeps a flag whole.
		expect(application.texts("id:requestCommand").join("").replaceAll("\u2060", "")).toBe(shown);
		expect(application.shows("text:/^Marks such as/")).toBe(true);
	});

test("marks them in what goes with a command, and in its lines as they are numbered", async () => {
	const application = await ask(
		permission({
			title: "Edit a file",
			content: [
				{ type: "change", path: "/etc/\u202Esdaol", oldText: "", newText: "\n\n\n\n\nls\r\n", scope: "onePlace" },
				{ type: "arguments", text: '{ "url": "exa\u200Bmple.com" }' },
			],
		}),
		"nothing",
		{ height: 780 },
	);

	expect(application.shows("/etc/⟨U+202E⟩sdaol")).toBe(true);
	expect(application.texts("id:codeBlock").join("")).toContain("exa⟨U+200B⟩mple.com");
	expect(application.shows("text:/^Marks such as/")).toBe(true);
});

test("shows the words of a plan that a view of Markdown leaves out", async () => {
	const words = ["<!-- one -->", "<details><summary>two</summary>", "[//]: # (three)"];
	const plan: PermissionContent = { type: "plan", text: `Read it.\n\n${words.join("\n\n")}\n\nThe end.` };
	const application = await ask(permission({ title: "Leave the plan mode", content: [plan] }), "nothing", {
		height: 780,
	});

	const shown = application.texts("id:requestBody").join("");

	for (const word of words) expect([word, shown.includes(word)]).toEqual([word, true]);
});

test("wraps a long line of arguments, so that nothing of it goes past the edge", async () => {
	const call: PermissionContent = { type: "arguments", text: `{ "url": "https://example.com/${"a".repeat(200)}" }` };
	const application = await ask(permission({ title: "Fetch", content: [call] }), "nothing", { height: 780 });

	expect(application.layout("id:codeBlock")?.height).toBeGreaterThan(60);
});

test("takes no answer that allows what the agent does not say", async () => {
	const application = await ask(permission({ title: " \u2800\n", detail: "" }), "nothing");

	expect(application.shows("The agent does not say what this allows.")).toBe(true);
	expect([application.enabled("role:button[Allow]"), application.enabled("role:button[Reject]")]).toEqual([
		false,
		true,
	]);

	const withChange = await ask(permission({ title: "", content: [change("/a")] }), "nothing");
	expect(withChange.enabled("role:button[Allow]")).toBe(true);
});

test("shows a command that comes after many empty lines", async () => {
	const application = await ask(permission({ title: `ls${"\n".repeat(400)}${COMMAND}` }), "nothing");
	const { shown, all } = seen(application);

	expect([shown, application.texts("id:requestCommand").join("").includes("⟨↵ ×399⟩")]).toEqual([all, true]);
	expect(application.shows("text:/^Marks such as/")).toBe(false);
});

describe("a question", () => {
	const options = ["Red", "Green", "Blue"].map((label) => ({ identifier: label, label, description: SENTENCE }));
	const question = { kind: "question", identifier: "question", status: "pending", title: SENTENCE.repeat(9) } as const;

	const questions = {
		"one option": {
			...question,
			detail: SENTENCE.repeat(9),
			input: { type: "choice", multiple: false, takesText: true, options },
		},
		"several options": { ...question, input: { type: "choice", multiple: true, takesText: true, options } },
		"a text of several lines": {
			...question,
			input: { type: "text", multiline: true, initialText: "A line\n".repeat(20) },
		},
		"a text of one line": { ...question, input: { type: "text", multiline: false } },
	} as const;

	for (const composer of Object.keys(COMPOSERS) as (keyof typeof COMPOSERS)[])
		for (const [name, request] of Object.entries(questions))
			test(`for ${name} keeps its text and its foot in sight, with ${composer} in the composer`, async () => {
				const application = await ask(request as Ask, composer);

				for (const height of WINDOW_HEIGHTS) {
					await application.setViewport(720, height);
					await application.wait(REST);

					const [card, body] = [edges(application, "id:request"), edges(application, "id:requestBody")];
					const bottom = application.shows("id:requestFoot")
						? edges(application, "id:requestFoot").bottom
						: body.bottom;

					expect({ height, isInSight: card.top >= edges(application, "id:transcript").top }).toEqual({
						height,
						isInSight: true,
					});

					expect({ height, isRead: body.bottom - body.top >= 60 }).toEqual({ height, isRead: true });
					expect({ height, isOver: bottom <= edges(application, "id:composer").top }).toEqual({ height, isOver: true });
				}
			});
});
