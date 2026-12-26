import type { Ask, PermissionContent, QuestionInput, Unknown } from "jade-client";
import type { AccessibilityNode, App, OpenOptions } from "nsh/test";

import { expect, open, test } from "nsh/test";

const WINDOW = { platform: "macos", width: 1200, height: 780 } as const;

const PERMISSION: Ask = {
	kind: "permission",
	identifier: "permission",
	title: "Run bun test",
	status: "pending",
	options: [
		{ identifier: "allow", name: "Allow", kind: "allowOnce" },
		{ identifier: "reject", name: "Reject", kind: "rejectOnce" },
	],
};

const PATH = "/work/notes.txt";

/** A request for the permission to do something with what goes with it. */
function permission(title: string, ...content: PermissionContent[]): Ask {
	return { ...PERMISSION, title, content } as Ask;
}

const EDIT = permission(`Edit ${PATH}`, {
	type: "change",
	path: PATH,
	oldText: "one\ntwo\n",
	newText: "one\nthree\nfour\n",
	scope: "onePlace",
});

const SYSTEMS = ["macOS", "Windows", "Linux"].map((label) => ({ identifier: label.toLowerCase(), label }));

function ask(input: QuestionInput, identifier = "question"): Ask {
	return { kind: "question", identifier, title: `Which ${identifier}?`, status: "pending", input };
}

const ONE = ask({ type: "choice", multiple: false, takesText: false, options: SYSTEMS }, "one");
const SEVERAL = ask({ type: "choice", multiple: true, takesText: false, options: SYSTEMS }, "several");

/** The same two, of an agent that also takes an answer in the words of the person. */
const ONE_OR_OWN = ask({ type: "choice", multiple: false, takesText: true, options: SYSTEMS }, "one");
const SEVERAL_AND_OWN = ask({ type: "choice", multiple: true, takesText: true, options: SYSTEMS }, "several");

const OWN = "label:Another answer";

/** A card comes into its place in this time, and takes answers this long after that. */
const ARRIVAL = 400;
const PAUSE = 500;

/**
 * The application with the session open whose agent asks, once its card takes answers. The caret is in its composer. The
 * clock moves only with the steps of the test.
 */
async function openAsking(requests: Ask[], options?: OpenOptions): Promise<App> {
	const application = await openJustAsking(requests, options);

	await rest(application);

	return application;
}

/** Waits until the card that shows takes answers. */
async function rest(application: App) {
	await application.wait(ARRIVAL + PAUSE);
}

/** The same at the moment when the card comes. */
async function openJustAsking(requests: Ask[], options?: OpenOptions): Promise<App> {
	const application = await open("./controls.tsx", { ...WINDOW, clock: {}, ...options });

	await application.press("text:Update the threat model");
	for (const request of requests) await application.host.send("ask", request);

	return application;
}

function readable(node: AccessibilityNode | null): AccessibilityNode[] {
	return node === null ? [] : [node, ...node.children.flatMap(readable)];
}

/** The answers that the person gave, as the source got them. */
function answers(application: App): string[] {
	const told = application.texts().find((text) => text.startsWith("answers: ")) ?? "";

	return told.slice("answers: ".length).split("; ").filter(Boolean);
}

async function type(application: App, text: string) {
	for (const key of text) await application.keyboard.press(key === " " ? "space" : key);
}

/** Moves the keyboard back from the composer, whose stops before it are those of the card from its end. */
async function goBack(application: App, stops: number) {
	for (let stop = 0; stop < stops; stop += 1) await application.keyboard.press("shift+tab");
}

/** Whether a request shows, also once the motion that takes it away has ended. A next one takes answers then. */
async function shows(application: App, title: string): Promise<boolean> {
	await rest(application);

	return application.shows(`text:${title}`);
}

test("sends the options that the person picked, and leaves the text in the composer as it is", async () => {
	const application = await openAsking([SEVERAL]);
	const send = "role:button[Send the answer]";

	await type(application, "half");
	expect(application.enabled(send)).toBe(false);

	await application.press("role:checkbox[Linux]");
	await application.press("role:checkbox[macOS]");
	await application.press("role:checkbox[Windows]");
	await application.press("role:checkbox[Windows]");
	await application.press(send);

	expect(answers(application)).toEqual(['{"type":"choice","options":["macos","linux"]}']);
	expect([await shows(application, "Which several?"), application.value("Prompt")]).toEqual([false, "half"]);

	// The caret is back where it was.
	await type(application, "k");
	expect(application.value("Prompt")).toBe("halfk");
});

for (const request of [
	PERMISSION,
	ONE,
	SEVERAL,
	ask({ type: "confirmation" }),
	ask({ type: "text", multiline: false }),
])
	test(`answers nothing with Return in the composer: ${request.kind} ${request.identifier}`, async () => {
		const application = await openAsking([request]);

		await type(application, "go on");
		await application.keyboard.press("enter");
		expect([answers(application), application.value("Prompt")]).toEqual([[], ""]);

		// It waits for the end of the turn, and the request before it.
		expect(application.shows("1 queued message")).toBe(true);
	});

for (const { request, press, stops, answer } of [
	{ request: PERMISSION, press: "Allow", stops: 2, answer: "allow" },
	{ request: PERMISSION, press: "Reject", stops: 1, answer: "reject" },
	{ request: ONE, press: "Windows", stops: 2, answer: '{"type":"choice","options":["windows"]}' },
	{
		request: ask({ type: "confirmation" }),
		press: "Yes",
		stops: 2,
		answer: '{"type":"confirmation","confirmed":true}',
	},
	{
		request: ask({ type: "confirmation" }),
		press: "No",
		stops: 1,
		answer: '{"type":"confirmation","confirmed":false}',
	},
	{ request: SEVERAL, press: "Dismiss the question", stops: 4, answer: '{"type":"dismissed"}' },
])
	for (const way of ["pointer", "keyboard"])
		test(`answers with one press of ${press} with the ${way}, and gives the caret to the composer`, async () => {
			const application = await openAsking([request]);
			const button = `role:button[${press}]`;

			if (way === "pointer") await application.press(button);

			if (way === "keyboard") {
				await goBack(application, stops);
				await application.keyboard.press("space");
			}

			expect(answers(application)).toEqual([answer]);

			await type(application, "k");
			expect(application.value("Prompt")).toBe("k");
			expect(await shows(application, "The agent asks for permission")).toBe(false);
			expect(application.count(button)).toBe(0);
		});

test("answers with a text, by Return in one line and by the button in several", async () => {
	const application = await openAsking([ask({ type: "text", multiline: false, placeholder: "main" }, "branch")]);
	const field = "label:Which branch?";

	await application.press(field);
	await application.keyboard.press("enter");
	expect(answers(application)).toEqual([]);

	await type(application, "next");
	await application.keyboard.press("enter");
	expect(answers(application)).toEqual(['{"type":"text","text":"next"}']);
	expect(await shows(application, "Which branch?")).toBe(false);

	await application.host.send("ask", ask({ type: "text", multiline: true, initialText: "One" }, "notes"));
	await rest(application);
	await application.press("label:Which notes?");
	await application.keyboard.press("end");
	await application.keyboard.press("enter");
	await type(application, "two");
	expect(application.value("label:Which notes?")).toBe("One\ntwo");

	await application.press("label:Send the answer");
	expect(answers(application).at(-1)).toBe('{"type":"text","text":"One\\ntwo"}');
});

for (const way of ["Return", "the button"])
	test(`answers a question with options in the words of the person, by ${way}`, async () => {
		const application = await openAsking([ONE_OR_OWN]);
		const send = "id:ownAnswer >> role:button[Send the answer]";

		await application.press(OWN);
		await application.keyboard.press("space");
		await application.keyboard.press("enter");
		expect([answers(application), application.enabled(send)]).toEqual([[], false]);

		await application.keyboard.press("backspace");
		await type(application, "both");

		if (way === "Return") await application.keyboard.press("enter");

		if (way === "the button") await application.press(send);

		expect(answers(application)).toEqual(['{"type":"choice","options":[],"text":"both"}']);
		expect(await shows(application, "Which one?")).toBe(false);

		await type(application, "k");
		expect(application.value("Prompt")).toBe("k");
	});

test("answers with one press of an option, also after the person wrote something", async () => {
	const application = await openAsking([ONE_OR_OWN]);

	await application.press(OWN);
	await type(application, "half");
	await application.press("role:button[Windows]");
	expect(answers(application)).toEqual(['{"type":"choice","options":["windows"]}']);
});

test("sends a text with the options that the person picked, by the button for both", async () => {
	const application = await openAsking([SEVERAL_AND_OWN]);
	const send = "role:button[Send the answer]";

	await application.press(OWN);
	await type(application, "ipad");
	expect([application.count(send), application.enabled(send)]).toEqual([1, true]);

	await application.keyboard.press("enter");
	await type(application, "too");
	expect(answers(application)).toEqual([]);

	await application.press("role:checkbox[Linux]");
	await application.press(send);
	expect(answers(application)).toEqual(['{"type":"choice","options":["linux"],"text":"ipad\\ntoo"}']);
});

test("sends a text alone where the person could pick several, and no blank one", async () => {
	const application = await openAsking([SEVERAL_AND_OWN]);
	const send = "role:button[Send the answer]";

	await application.press(OWN);
	await application.keyboard.press("space");
	expect(application.enabled(send)).toBe(false);

	await application.press("role:checkbox[macOS]");
	await application.press(send);
	expect(answers(application)).toEqual(['{"type":"choice","options":["macos"]}']);

	await application.host.send("ask", { ...SEVERAL_AND_OWN, identifier: "next" });
	await application.waitFor(OWN);
	await rest(application);
	await application.type(OWN, "None");
	await application.press(send);
	expect(answers(application).at(-1)).toBe('{"type":"choice","options":[],"text":"None"}');
});

test("shows no field for a question that takes only its options", async () => {
	const application = await openAsking([ONE]);
	expect([application.shows("role:button[Windows]"), application.count("id:ownAnswer")]).toEqual([true, 0]);
});

test("reaches the own answer with the keyboard, after the options", async () => {
	const application = await openAsking([ONE_OR_OWN]);

	// The button in the field is off, so it is no stop.
	await goBack(application, 1);
	await type(application, "own");
	expect(application.value(OWN)).toBe("own");

	await goBack(application, 1);
	await application.keyboard.press("space");
	expect(answers(application)).toEqual(['{"type":"choice","options":["linux"]}']);
});

for (const { name, request, shown, group } of [
	{ name: "an edit", request: EDIT, shown: ["two", "three", "four"], group: "lines added: 2, removed: 1" },
	{
		name: "an edit of every place",
		request: permission("Edit it", { type: "change", path: PATH, oldText: "a", newText: "b", scope: "everyPlace" }),
		shown: ["This changes every place where the file has this text.", PATH],
		group: "lines added: 1, removed: 1",
	},
	{
		name: "a file that the agent writes whole",
		request: permission("Write it", { type: "change", path: PATH, newText: "one\ntwo\n", scope: "wholeFile" }),
		shown: [
			"This becomes the whole file. If the file is there already, the agent does not say what it holds.",
			"one",
			"two",
		],
		group: "Text for /work/notes.txt, lines: 2",
	},
	{
		name: "an edit whose old text the agent does not say",
		request: permission("Edit it", { type: "change", path: PATH, newText: "one", scope: "onePlace" }),
		shown: ["The agent does not say which text this replaces."],
		group: "Text for /work/notes.txt, lines: 1",
	},
	{
		name: "a plan",
		request: permission("Leave plan mode", { type: "plan", text: "# The date\n\n1. Read the **notes**" }),
		shown: ["The date", "Read the notes"],
		group: "Plan",
	},
	{
		name: "the arguments of a call",
		request: permission("mcp__notes__delete", { type: "arguments", text: '{\n  "note": 7\n}' }),
		shown: ["mcp__notes__delete", '{\n  "note": 7\n}'],
		group: "Arguments",
	},
])
	test(`shows ${name} before the person allows it, also to a screen reader`, async () => {
		const application = await openAsking([request]);
		await application.wait(500);

		const texts = application.texts();
		for (const text of shown) expect(texts).toContain(text);

		const groups = readable(application.accessibility()).filter((view) => view.role === "group");
		expect(groups.filter((view) => view.name?.includes(group))).toHaveLength(1);

		await application.press("role:button[Reject]");
		expect(answers(application)).toEqual(["reject"]);
	});

test("says over a request what of it does not show, and where it is cut", async () => {
	const application = await openAsking([
		permission(
			"Edit them",
			{ type: "table" as Unknown },
			{
				type: "change",
				path: PATH,
				oldText: "one",
				newText: "two",
				scope: "lines" as Unknown,
				charactersLeftOut: 1200,
			},
			{ type: "plan", text: "Read", charactersLeftOut: 34 },
		),
	]);

	await application.wait(500);

	const place = (text: string) => edges(application, `text:${text}`).top;

	const order = [
		"This request is too long to show all of it. 1,234 characters are missing.",
		"This version of Jade cannot show all that this request allows. Update Jade to see the rest.",
		"Edit them",
		"This version of Jade cannot tell where in the file this goes. Update Jade to see it.",
		"1,200 characters are missing here.",
		"Read",
		"34 characters are missing here.",
	].map(place);

	expect(order).toEqual(order.toSorted((one, other) => one - other));
});

test("counts what is missing of the title and of the answers too, also in a question", async () => {
	const missing = (characters: string) =>
		`text:This request is too long to show all of it. ${characters} characters are missing.`;

	const [allow, reject] = PERMISSION.options;

	const application = await openAsking([
		{
			...permission("Run bun test…", { type: "plan", text: "Read", charactersLeftOut: 34 }),
			charactersLeftOut: 1200,
			options: [allow, { ...reject, name: "Reject…", charactersLeftOut: 6 }],
		} as Ask,
	]);

	expect(edges(application, missing("1,240")).top).toBeLessThan(edges(application, "text:/^Run bun/").top);

	await application.press("role:button[Reject…]");
	await application.host.send("ask", {
		...ONE,
		title: SENTENCE.repeat(9),
		charactersLeftOut: 1200,
		input: { type: "choice", multiple: false, options: [{ ...SYSTEMS[0], charactersLeftOut: 5 }, SYSTEMS[1]] },
	});

	await rest(application);

	// It is over the whole title, which can be long, and in sight.
	const [notice, body] = [edges(application, missing("1,205")), edges(application, "id:requestBody")];
	expect([notice.top, notice.bottom < body.bottom]).toEqual([body.top, true]);

	await application.press("text:macOS");
	expect(answers(application)).toEqual(["reject", '{"type":"choice","options":["macos"]}']);
});

test("tells a screen reader what a request holds as it comes", async () => {
	const said: string[] = [];

	const application = await openAsking([], {
		modules: { nsh: { announce: (text: string) => void said.push(text) } },
	});

	await application.host.send("ask", EDIT);
	await rest(application);
	await application.press("role:button[Reject]");
	await application.host.send("ask", { ...ONE, charactersLeftOut: 12 });
	await application.wait(500);

	expect(said.filter((text) => text.startsWith("The agent asks"))).toEqual([
		"The agent asks for permission: Edit /work/notes.txt. Change of /work/notes.txt, lines added: 2, removed: 1",
		"The agent asks: Which one?. This request is too long to show all of it. 12 characters are missing.",
	]);
});

for (const { width, height } of [
	{ width: 720, height: 480 },
	{ width: 1200, height: 780 },
])
	test(`has all of a long change in reach, with the answers in sight, at ${width} by ${height}`, async () => {
		const linesOf = (count: number) => Array.from({ length: count }, (_, index) => `line ${index + 1}`).join("\n");
		const write = (count: number) =>
			permission("Write it", { type: "change", path: PATH, newText: linesOf(count), scope: "wholeFile" });

		const application = await openAsking([{ ...write(100), identifier: "long" } as Ask, write(3000)], {
			width,
			height,
		});

		const areAnswersWhole = () =>
			["Allow", "Reject"].every((answer) => application.layout(`role:button[${answer}]`)?.clipped === false);

		await application.wait(500);
		expect(areAnswersWhole()).toBe(true);

		// It is as high as its lines, so what scrolls around it has them all.
		const body = edges(application, "id:requestBody");
		await application.scroll("id:requestBody", 100_000);
		expect(edges(application, "text:line 100").bottom).toBeLessThanOrEqual(body.bottom);

		// A longer one draws only the lines in sight, and is not higher than what scrolls around it.
		await application.press("role:button[Reject]");
		await application.wait(700);
		expect([application.count("text:line 1"), application.count("text:line 3000")]).toEqual([1, 0]);
		expect(areAnswersWhole()).toBe(true);

		const { height: shown = 0 } = application.layout("id:change") ?? {};
		expect(shown).toBeLessThanOrEqual(application.layout("id:requestBody")?.height ?? 0);
	});

test("shows a change whose line is too long to wrap in a region that scrolls, with the answers in sight", async () => {
	const line = "x".repeat(60_000);
	const application = await openAsking([
		permission("Write it", { type: "change", path: PATH, newText: line, scope: "wholeFile" }),
	]);

	await application.wait(500);
	expect(application.layout("id:change")?.width).toBeGreaterThan(300_000);
	expect(application.layout("id:changeBox")?.width).toBeLessThan(800);
	expect(application.layout("role:button[Allow]")?.clipped).toBe(false);
});

test("keeps a change in sight while the answer of another client takes its place, and lets nobody answer it", async () => {
	const application = await openAsking([EDIT], { clock: {} });
	await application.wait(500);

	await application.host.send("answerElsewhere", "Phone");
	await application.wait(100);
	expect([application.count("id:change"), application.shows("text:Answered in Phone")]).toEqual([1, true]);

	const names = readable(application.accessibility()).map((view) => view.name);
	expect(names).toContain("Answered in Phone");
	expect(names).not.toContain("Allow");

	await application.wait(500);
	expect(application.count("id:change")).toBe(0);
});

const NEXT = { ...EDIT, identifier: "next" } as Ask;

/**
 * Presses a button of the card that came last, before that takes answers. The card before it is still there for a moment.
 * Where a card has only answers, the pointer reaches the card and not the button, which a test cannot press then.
 */
async function pressEarly(application: App, button: string) {
	const selector = `role:button[${button}]`;
	const refusal = await application
		.press(`${selector} >> nth=${application.count(selector) - 1}`)
		.then(() => undefined, String);

	if (refusal === undefined) return;

	expect(refusal).toContain("is covered");
	const card = `id:request >> nth=${application.count("id:request") - 1}`;
	await application.touch([{ id: 1, actions: [{ type: "down", target: card }, { type: "up" }] }]);
}

for (const reducedMotion of [false, true]) {
	const arrival = reducedMotion ? 0 : ARRIVAL;
	const motion = reducedMotion ? "with less motion" : "with its motion";

	// A press of a test can take 150 ms of the clock itself.
	for (const moment of new Set([0, arrival, arrival + PAUSE - 200]))
		test(`answers nothing of the next request with a press ${moment} ms after the answer of the first, ${motion}`, async () => {
			const application = await openAsking([PERMISSION, NEXT], { reducedMotion });

			await application.press("role:button[Allow]");
			await application.wait(moment);
			await pressEarly(application, "Allow");
			expect(answers(application)).toEqual(["allow"]);

			// The press counts for nothing later either, and the request takes the one that is meant for it.
			await rest(application);
			expect(answers(application)).toEqual(["allow"]);
			await application.press("role:button[Reject]");
			expect(answers(application)).toEqual(["allow", "reject"]);
		});

	test(`takes an answer ${PAUSE} ms after the card is in its place, ${motion}`, async () => {
		const application = await openAsking([PERMISSION, NEXT], { reducedMotion });

		await application.press("role:button[Allow]");
		await application.wait(arrival + PAUSE);
		await application.press("role:button[Reject]");
		expect(answers(application)).toEqual(["allow", "reject"]);
	});
}

test("answers one request with many quick presses, and the next one after a pause", async () => {
	const application = await openAsking([PERMISSION, NEXT]);

	for (let press = 0; press < 12; press += 1) {
		await pressEarly(application, "Allow");
		await application.wait(PAUSE - 200);
	}

	expect(answers(application)).toEqual(["allow"]);

	await application.wait(PAUSE);
	await application.press("role:button[Allow]");
	expect(answers(application)).toEqual(["allow", "allow"]);
});

for (const key of ["space", "enter"])
	test(`answers nothing with a ${key} that is held as the next request comes, and the next one after a pause`, async () => {
		const application = await openAsking([PERMISSION, NEXT]);

		await goBack(application, 2);
		await application.keyboard.press(key);
		await goBack(application, 2);

		for (let repeat = 0; repeat < 40; repeat += 1) {
			await application.keyboard.press(key);
			await application.wait(50);
		}

		expect(answers(application)).toEqual(["allow"]);

		await application.wait(PAUSE);
		await application.keyboard.press(key);
		expect(answers(application)).toEqual(["allow", "allow"]);
	});

for (const { request, button, answer } of [
	{ request: PERMISSION, button: "Allow", answer: "allow" },
	{ request: ONE, button: "Windows", answer: '{"type":"choice","options":["windows"]}' },
	{ request: ONE_OR_OWN, button: "Linux", answer: '{"type":"choice","options":["linux"]}' },
	{ request: ask({ type: "confirmation" }), button: "Yes", answer: '{"type":"confirmation","confirmed":true}' },
	{ request: SEVERAL, button: "Dismiss the question", answer: '{"type":"dismissed"}' },
]) {
	test(`answers nothing with a press of ${button} as its card comes, and looks the same to a screen reader before and after`, async () => {
		const application = await openJustAsking([request]);
		const read = () => readable(application.accessibility()).filter((view) => view.name === button);

		const before = read();
		await pressEarly(application, button);
		await application.wait(ARRIVAL);
		await pressEarly(application, button);
		expect(answers(application)).toEqual([]);

		await application.wait(PAUSE);
		expect(read()).toEqual(before);
		expect(before.map(({ disabled }) => disabled)).toEqual([false]);

		await application.press(`role:button[${button}]`);
		expect(answers(application)).toEqual([answer]);
	});

	test(`answers nothing with a press of ${button} as its session opens`, async () => {
		const application = await openAsking([request]);

		await application.press("text:Run plugins in JavaScript");
		await application.press("text:Update the threat model");
		await pressEarly(application, button);
		expect(answers(application)).toEqual([]);

		await application.wait(PAUSE);
		await application.press(`role:button[${button}]`);
		expect(answers(application)).toEqual([answer]);
	});
}

test("answers nothing when a press that began before the card ends over its answer", async () => {
	const application = await openAsking([PERMISSION]);
	const answer = edges(application, "role:button[Reject]");

	await application.press("role:button[Reject]");
	await rest(application);
	expect(application.count("id:request")).toBe(0);

	const transcript = edges(application, "id:transcript");
	const middle = (edge: Edges) => ({ x: (edge.left + edge.right) / 2, y: (edge.top + edge.bottom) / 2 });
	const [from, to] = [middle(transcript), middle(answer)];

	await application.dragAndHold("id:transcript", { x: to.x - from.x, y: to.y - from.y });
	await application.host.send("ask", NEXT);
	await rest(application);
	await application.drop();
	expect(answers(application)).toEqual(["reject"]);

	await application.press("role:button[Reject]");
	expect(answers(application)).toEqual(["reject", "reject"]);
});

test("answers nothing with a press that was meant for what the request asked before its agent changed it", async () => {
	const application = await openAsking([PERMISSION]);

	await application.host.send("ask", EDIT);
	await pressEarly(application, "Allow");
	expect([answers(application), await shows(application, `Edit ${PATH}`)]).toEqual([[], true]);

	await application.press("role:button[Allow]");
	expect(answers(application)).toEqual(["allow"]);
});

test("keeps what the person picks and writes as the card comes", async () => {
	const application = await openJustAsking([SEVERAL_AND_OWN]);
	const send = "role:button[Send the answer]";

	await application.press("role:checkbox[Linux]");
	await application.press(OWN);
	await type(application, "ipad");
	await application.press(send);
	expect(answers(application)).toEqual([]);

	await rest(application);
	await application.press(send);
	expect(answers(application)).toEqual(['{"type":"choice","options":["linux"],"text":"ipad"}']);
});

test("takes the caret into the own answer at once, as the session opens again", async () => {
	const application = await openAsking([ONE_OR_OWN]);

	await application.press("text:Run plugins in JavaScript");
	await application.press("text:Update the threat model");
	await application.press(OWN);
	await type(application, "both");
	expect([application.value(OWN), application.value("Prompt")]).toEqual(["both", ""]);
});

test("keeps the text of an answer that Return sends as the card comes", async () => {
	const application = await openJustAsking([ask({ type: "text", multiline: false }, "branch")]);

	await application.press("label:Which branch?");
	await type(application, "next");
	await application.keyboard.press("enter");
	expect([answers(application), application.value("label:Which branch?")]).toEqual([[], "next"]);

	await rest(application);
	await application.keyboard.press("enter");
	expect(answers(application)).toEqual(['{"type":"text","text":"next"}']);
});

test("counts the requests that wait, and shows the oldest", async () => {
	const application = await openAsking([PERMISSION, ONE]);
	expect([application.shows("text:The agent asks for permission"), application.shows("text:1 of 2")]).toEqual([
		true,
		true,
	]);

	await application.press("role:button[Allow]");
	expect(await shows(application, "Which one?")).toBe(true);
	expect([application.shows("text:The agent asks for permission"), application.shows("text:/ of /")]).toEqual([
		false,
		false,
	]);
});

test("keeps what the person picked while another session is open", async () => {
	const application = await openAsking([SEVERAL]);
	const isPicked = () =>
		readable(application.accessibility()).find((view) => view.name === "Linux")?.checked === "true";

	await application.press("role:checkbox[Linux]");
	await application.press("text:Run plugins in JavaScript");
	expect(application.shows("text:Which several?")).toBe(false);

	await application.press("text:Update the threat model");
	expect([application.shows("text:Which several?"), isPicked()]).toEqual([true, true]);
});

test("keeps the own answer of the person while another session is open", async () => {
	const application = await openAsking([ONE_OR_OWN]);

	await application.press(OWN);
	await type(application, "half");
	await application.press("text:Run plugins in JavaScript");
	expect(application.count(OWN)).toBe(0);

	await application.press("text:Update the threat model");
	expect(application.value(OWN)).toBe("half");
});

test("says that an answer did not arrive, keeps it, and sends it again", async () => {
	const application = await openAsking([SEVERAL]);
	const failure = "The answer did not reach the agent. The host is away. Try again once Jade is connected to it.";

	await application.host.send("failing", { reason: "hostAway" });
	await application.press("role:checkbox[Linux]");
	await application.press("role:button[Send the answer]");
	expect(await shows(application, failure)).toBe(true);

	await application.host.send("failing", false);
	await application.press("role:button[Send the answer]");
	expect(answers(application)).toHaveLength(2);
	expect([await shows(application, failure), application.shows("text:Which several?")]).toEqual([false, false]);
});

for (const { client, said } of [
	{ client: "Jade on the phone", said: "Answered in Jade on the phone" },
	{ client: "", said: "Answered in another place" },
])
	test(`says that ${client || "a client without a name"} answered, until the person closes that`, async () => {
		const application = await openAsking([ONE]);

		// The keyboard was on an answer that goes.
		await goBack(application, 2);
		await application.host.send("answerElsewhere", client);
		expect([await shows(application, said), application.shows("text:Which one?")]).toEqual([true, false]);

		await type(application, "k");
		expect([answers(application), application.value("Prompt")]).toEqual([[], "k"]);

		await application.press("label:Close");
		expect(await shows(application, said)).toBe(false);
		await type(application, "k");
		expect(application.value("Prompt")).toBe("kk");
	});

test("says that another client answered over the request that comes next", async () => {
	const application = await openAsking([ONE, SEVERAL]);

	await application.host.send("answerElsewhere", "Jade on the phone");
	expect(await shows(application, "Which several?")).toBe(true);
	expect(application.shows("text:Answered in Jade on the phone")).toBe(true);

	await application.press("role:button[Dismiss the question]");
	expect(await shows(application, "Answered in Jade on the phone")).toBe(false);
});

test("takes the request away with the turn that the person stops", async () => {
	const application = await openAsking([ONE]);

	await application.press("label:Stop");
	expect([await shows(application, "Which one?"), answers(application)]).toEqual([false, []]);
	expect(application.count("label:Send")).toBe(1);
});

type Edges = { left: number; right: number; top: number; bottom: number };

function edges(application: App, selector: string): Edges {
	const frame = application.layout(selector);

	if (frame === null) throw new Error(`Nothing matches ${selector}`);

	return { left: frame.x, right: frame.x + frame.width, top: frame.y, bottom: frame.y + frame.height };
}

for (const reducedMotion of [false, true])
	test(`puts the card on the edge of the field, and no message behind it${reducedMotion ? ", with less motion" : ""}`, async () => {
		const application = await openAsking([ONE], { reducedMotion });
		await application.wait(500);

		const [card, field] = [edges(application, "id:attachment"), edges(application, "id:composer")];
		const corner = application.viewStyle("id:composer")?.cornerRadii?.[0] ?? 0;
		expect([card.left - field.left, field.right - card.right, card.bottom]).toEqual([corner, corner, field.top]);
		expect(edges(application, "text:/^Done. It names/").bottom).toBeLessThanOrEqual(card.top);
	});

const SENTENCE = "A sentence about it that needs more than one line of a small window. ";

const LONG: Ask = {
	...SEVERAL_AND_OWN,
	title: SENTENCE.repeat(2).trim(),
	detail: `The start. ${SENTENCE.repeat(12)}`,
	input: {
		type: "choice",
		multiple: true,
		takesText: true,
		options: SYSTEMS.map((system) => ({ ...system, description: SENTENCE })),
	},
} as Ask;

for (const { width, height } of [
	{ width: 720, height: 480 },
	{ width: 1200, height: 780 },
])
	test(`keeps the title and the button of a long question in sight, and each option in reach, at ${width} by ${height}`, async () => {
		const application = await openAsking([LONG], { width, height });
		await application.wait(500);

		const card = edges(application, "id:request");
		const isWhole = (selector: string) => {
			const { top, bottom } = edges(application, selector);

			return top >= card.top && bottom <= card.bottom;
		};

		const send = "role:button[Send the answer]";
		expect(card.bottom).toBeLessThanOrEqual(edges(application, "id:composer").top);
		expect([isWhole(`text:${LONG.title}`), isWhole(send)]).toEqual([true, true]);

		await application.host.send("failing", { reason: "hostAway" });
		await application.press("text:Linux");
		await application.press(send);
		await application.wait(300);
		expect(isWhole("text:/^The answer did not reach the agent/")).toBe(true);

		// The options are still there after the failure.
		await application.host.send("failing", false);
		await application.press("text:macOS");
		await application.type(OWN, "None");
		await application.press(send);
		expect(answers(application).at(-1)).toBe('{"type":"choice","options":["macos","linux"],"text":"None"}');
	});

test("shows all of a long answer to a permission, in more than one line", async () => {
	const name = `Yes, and do not ask again for ${"bun test and bun run commands and ".repeat(4)}git status`;
	const application = await openAsking(
		[
			{
				...PERMISSION,
				options: [{ identifier: "always", name, kind: "allowAlways" }, ...PERMISSION.options],
			} as Ask,
		],
		{ width: 720, height: 480 },
	);

	await application.wait(500);

	const [answer, card] = [edges(application, `role:button[${name}]`), edges(application, "id:request")];
	expect([answer.right < card.right, answer.bottom - answer.top > 28]).toEqual([true, true]);
	expect(application.layout(`text:${name}`)).toMatchObject({ clipped: false });

	await application.press("role:button[Reject]");
	expect(answers(application)).toEqual(["reject"]);
});

// A test cannot see an outline, and what cuts it is all that it can tell.
test("leaves the ring of each answer its room in the region that cuts it", async () => {
	const names = [
		"Allow",
		"Always allow what is in this folder and in every folder under it ".repeat(3).trim(),
		"Reject",
	];
	const options = names.map((name, index) => ({
		identifier: name,
		name,
		kind: index === 2 ? "rejectOnce" : "allowOnce",
	}));

	const application = await openAsking([{ ...PERMISSION, options } as Ask]);

	for (const name of names) {
		const region = application.layout(name === "Reject" ? "id:requestRejection" : "id:requestAnswers");
		if (!region) throw new Error(`The region of ${name} does not show`);

		const answer = application.layout(`role:button[${name}]`);
		if (!answer) throw new Error(`${name} does not show`);

		const room = Math.min(
			answer.x - region.x,
			answer.y - region.y,
			region.x + region.width - answer.x - answer.width,
			region.y + region.height - answer.y - answer.height,
		);

		// The ring is 2 points wide and 2 points away.
		expect([name, room]).toEqual([name, 4]);
	}
});

test("ends the options in the middle of one when not all of them fit", async () => {
	const application = await openAsking([{ ...LONG, detail: undefined } as Ask], { width: 720, height: 480 });
	await application.wait(500);

	const { bottom } = edges(application, "id:requestBody");

	// The sentence of the option at the end starts in sight or right after it, and the next option is out of sight.
	const shown = SYSTEMS.filter(({ label }) => edges(application, `text:${label}`).top < bottom);
	const last = edges(application, `text:${shown.at(-1)?.label}`);
	const sentence = edges(
		application,
		`text:/^A sentence about it that needs more than one line of a small window. $/ >> nth=${shown.length - 1}`,
	);

	expect(shown.length).toBeGreaterThan(0);
	expect(last.bottom).toBeLessThanOrEqual(bottom);
	expect(sentence.bottom).toBeGreaterThan(bottom);
});

test("scrolls a long detail with the keyboard, from the stop of Tab before the options", async () => {
	const application = await openAsking([LONG], { width: 720, height: 480 });
	const start = () => edges(application, "text:/^The start/").top;
	await application.wait(500);

	await goBack(application, 5);
	await application.keyboard.press("home");
	const top = start();

	await application.keyboard.press("down");
	expect(start()).toBe(top - 40);
	await application.keyboard.press("home");
	expect(start()).toBe(top);
});

test("scrolls nothing with the arrows, and adds no stop of Tab, where all of a question fits", async () => {
	const application = await openAsking([ONE]);

	await goBack(application, 4);
	await application.keyboard.press("tab");
	await application.keyboard.press("space");
	expect(answers(application)).toEqual(['{"type":"choice","options":["macos"]}']);
});

test("fits a long command and a long text in the smallest window, with the answers in sight", async () => {
	const command = "bun test --coverage && ".repeat(80);
	const application = await openAsking([{ ...PERMISSION, title: command }], { width: 720, height: 480 });

	for (const text of ["", "1\n2\n3\n4\n5\n6\n7\n8\n9\n10\n11"]) {
		if (text !== "") await application.paste("Prompt", { text });

		await application.wait(500);
		expect(edges(application, "id:request").top).toBeGreaterThanOrEqual(edges(application, "id:transcript").top);

		for (const answer of ["Allow", "Reject"]) {
			expect(application.layout(`role:button[${answer}]`)).toMatchObject({ clipped: false });
			expect(edges(application, `role:button[${answer}]`).bottom).toBeLessThan(edges(application, "id:composer").top);
		}
	}
});
