import type { App, OpenOptions } from "nsh/test";

import { describe, expect, open, test } from "nsh/test";

import { queueMenu } from "../../src/components/molecules/prompt-queue/menu";

const WINDOW = { platform: "macos", width: 1200, height: 780 } as const;
const PROMPT = "label:Prompt";
const EDIT = "label:Changing a queued message";
const ROW = "id:queuedPrompt";
const HEAD = "id:queueHead";
const TOGGLE = "id:queueToggle";
const FIRST = "Run the tests of the host too.";
const SECOND = "text:/^Then look at the errors/";

/** The queue is in its place after this, and a press that came with a change of the field counts again. */
const REST = 600;

/** The application with that session open and the caret in its composer. */
async function openSession(title: string, options?: OpenOptions): Promise<App> {
	const application = await open("./queues.tsx", { ...WINDOW, clock: {}, ...options });

	await application.press(`text:${title} >> nth=0`);
	await application.wait(REST);

	return application;
}

/** The same with every message of its queue in sight, and not the next one alone. */
async function openList(title: string, options?: OpenOptions): Promise<App> {
	const application = await openSession(title, options);

	if (application.count(TOGGLE) > 0) await application.press(TOGGLE);

	await application.wait(REST);

	return application;
}

/** What the window asked of the queue so far. */
function asked(application: App): string[] {
	const told = application.texts().find((text) => text.startsWith("asked: ")) ?? "";

	return told.slice("asked: ".length).split(" | ").filter(Boolean);
}

/** How many of the views that `selector` finds can be seen. */
function visible(application: App, selector: string): number {
	return Array.from({ length: application.count(selector) }).filter(
		(_, index) => application.viewStyle(`${selector} >> nth=${index}`)?.effectiveOpacity !== 0,
	).length;
}

async function press(application: App, ...keys: string[]) {
	for (const key of keys) await application.keyboard.press(key);
}

/** The messages that wait, from the top, by the first word of their text. */
function waiting(application: App): string[] {
	const words = [
		[FIRST, "Run"],
		["Then", "Then"],
		["4 images", "images"],
		["next", "next"],
	] as const;

	const places = words.flatMap(([text, word]) => {
		const place = application.layout(`${ROW} >> text:/^${text}/`);

		return place ? [{ word, y: place.y }] : [];
	});

	return places.toSorted((first, second) => first.y - second.y).map(({ word }) => word);
}

describe("a message during a turn", () => {
	test("waits over the composer, and goes into the transcript as the turn ends", async () => {
		const application = await openSession("No message");

		await application.type(PROMPT, "next");
		expect(application.enabled("label:Send when the agent is done")).toBe(true);
		await press(application, "enter");
		expect([application.value(PROMPT), waiting(application)]).toEqual(["", ["next"]]);

		await application.type(PROMPT, "half of another");
		await application.host.send("endTurn", "none");

		// It is there once at every moment.
		expect([application.count("text:next"), application.count(ROW)]).toEqual([1, 0]);
		expect(application.value(PROMPT)).toBe("half of another");
		await application.wait(REST);
		expect(application.count("text:next")).toBe(1);
	});

	test("goes at once when no turn runs, also over a paused queue", async () => {
		const application = await openList("Stopped by the person");

		await application.type(PROMPT, "go on like this");
		await press(application, "enter");
		await application.host.send("endTurn", "cancelled");
		await application.wait(REST);

		expect([application.count("text:go on like this"), application.count(ROW)]).toEqual([1, 3]);
		expect(application.shows("Queue paused: the agent did not finish.")).toBe(true);
	});

	test("stays in the field when 20 wait, and says over it what to do", async () => {
		const application = await openList("Twenty messages");

		await application.type(PROMPT, "one more");
		await press(application, "enter");
		await application.wait(REST);

		expect([application.value(PROMPT), application.count(ROW)]).toEqual(["one more", 20]);
		expect(application.shows("id:queueProblem >> text:/The queue is full with 20 messages. Remove one/")).toBe(true);

		await application.press("id:queueProblem >> label:Close");
		await application.wait(REST);
		expect(application.shows("id:queueProblem")).toBe(false);
	});
});

describe("the change of a message", () => {
	test("has the field for itself, and gives it back to the draft", async () => {
		const application = await openList("Three messages");

		await application.type(PROMPT, "a draft");
		await application.press(SECOND);
		await application.wait(REST);
		expect([application.value(EDIT)?.slice(0, 4), application.count("id:draftImage")]).toEqual(["Then", 2]);

		// The caret is at the end of the text.
		await press(application, "k");
		expect(application.value(EDIT)?.endsWith("last week.k")).toBe(true);

		await press(application, "mod+a");
		await application.type(EDIT, "Only this");
		await application.press("label:Remove Image 1 of 2");
		await application.press("label:Save the change");
		await application.wait(REST);

		expect(asked(application)).toEqual(["change second to Only this with 1"]);
		expect([application.value(PROMPT), application.shows("text:Only this")]).toEqual(["a draft", true]);
	});

	test("sends nothing with the second press of a double one that saves it", async () => {
		const application = await openList("Three messages");

		await application.type(PROMPT, "a draft");
		await application.press(`text:${FIRST}`);
		await application.wait(REST);
		await press(application, "k");
		await application.press("label:Save the change");
		await application.press("id:send");

		expect(asked(application)).toEqual([`change first to ${FIRST}k with 0`]);
		expect(application.value(PROMPT)).toBe("a draft");
	});

	test("takes no other image, and says so", async () => {
		const application = await openList("Three messages");

		await application.press(SECOND);
		await application.paste(EDIT, { uris: ["file:///Users/person/Desktop/Chart.png"] });

		expect(application.count("id:draftImage")).toBe(2);
		expect(application.shows("A queued message takes no new images. Send them with another message.")).toBe(true);
		expect(application.enabled("label:Add images")).toBe(false);
	});

	test("asks before it goes, only when the person wrote something", async () => {
		const application = await openList("Three messages");
		let answer = "Keep my text";
		application.onDialog(() => answer);

		await application.press(`text:${FIRST}`);
		await press(application, "escape");
		expect([application.dialogs().length, application.count(EDIT)]).toEqual([0, 0]);

		await application.press(`text:${FIRST}`);
		await press(application, "k", "escape");
		expect(application.dialogs().at(0)).toMatchObject({ title: "Discard your change?" });
		expect(application.value(EDIT)).toBe(`${FIRST}k`);

		// Another message would take its place.
		await application.press(SECOND);
		expect([application.dialogs().length, application.value(EDIT)]).toEqual([2, `${FIRST}k`]);

		answer = "Discard";
		await application.press(SECOND);
		expect(application.value(EDIT)?.slice(0, 4)).toBe("Then");
	});

	test("ends with the turn when the person wrote nothing, and the draft is back", async () => {
		const application = await openList("Three messages");

		await application.type(PROMPT, "a draft");
		await application.press(`text:${FIRST}`);
		await application.wait(REST);
		application.clock?.pause();
		await application.host.send("endTurn", "three");
		expect([application.count(EDIT), application.value(PROMPT)]).toEqual([0, "a draft"]);

		// A Return that was meant for the change sends nothing.
		await press(application, "enter");
		expect(asked(application)).toEqual([]);
	});

	for (const { ends, event, value, told } of [
		{
			ends: "the agent got the message",
			event: "endTurn",
			value: "three",
			told: "The agent already has this message.",
		},
		{
			ends: "somebody removed it",
			event: "leave",
			value: { session: "three", message: "first" },
			told: "This message is no longer in the queue.",
		},
	])
		test(`stays when ${ends} meanwhile, and goes as another message`, async () => {
			const application = await openList("Three messages");

			await application.type(PROMPT, "a draft");
			await application.press(`text:${FIRST}`);
			await press(application, "k");
			await application.host.send(event, value);
			expect([application.value(EDIT), application.shows(`text:/^${told}/`)]).toEqual([`${FIRST}k`, true]);

			await application.wait(REST);
			await press(application, "enter");
			await application.wait(REST);
			expect(asked(application)).toEqual([`send ${FIRST}k`]);
			expect([application.value(PROMPT), application.count(ROW)]).toEqual(["a draft", 3]);
		});

	test("is there after the application starts again, with the draft behind it", async () => {
		const application = await openList("Three messages");

		await application.type(PROMPT, "a draft");
		await application.press(SECOND);
		await application.press("label:Remove Image 1 of 2");
		await press(application, "k");

		const next = await openList("Three messages", { storage: application.storage() });
		expect([next.value(EDIT)?.endsWith("last week.k"), next.count("id:draftImage")]).toEqual([true, 1]);

		next.onDialog(() => "Discard");
		await press(next, "escape");
		await next.wait(REST);
		expect([next.value(PROMPT), next.count(EDIT)]).toEqual(["a draft", 0]);
	});
});

describe("a message that waits", () => {
	test("goes away with a press, and the same button gives its text back until the pointer leaves", async () => {
		const application = await openList("Three messages");

		await application.type(PROMPT, "a draft");
		await application.hover(SECOND);
		await application.press("label:Remove");
		await application.wait(REST);
		expect([asked(application), waiting(application)]).toEqual([["remove second"], ["Run", "Then", "images"]]);

		await application.press("label:Put back");
		await application.wait(REST);
		expect(waiting(application)).toEqual(["Run", "images"]);
		expect(application.value(PROMPT)?.startsWith("a draft\n\nThen look")).toBe(true);
		expect(application.count("id:draftImage")).toBe(2);

		await application.hover(`text:${FIRST}`);
		await application.press("label:Remove");
		await application.hover("id:transcript");
		await application.wait(REST);
		expect(waiting(application)).toEqual(["images"]);
	});

	test("moves, goes and leaves with the keyboard alone", async () => {
		const application = await openList("Three messages");

		// From the empty field to the row over it, and back.
		await press(application, "up", "down", "x", "backspace", "up", "up");
		await press(application, "alt+up");
		await application.wait(REST);
		expect(waiting(application)).toEqual(["Then", "Run", "images"]);

		await press(application, "alt+down", "alt+down", "alt+down");
		await application.wait(REST);
		expect(waiting(application)).toEqual(["Run", "images", "Then"]);

		await press(application, "home", "backspace", "down");
		expect(waiting(application)).toEqual(["Run", "images", "Then"]);

		// Its buttons are at the right.
		await press(application, "right", "right", "space", "down", "mod+enter");
		await application.wait(REST);
		expect(asked(application)).toEqual([
			"move second before first",
			"move second before third",
			"move second before nothing",
			"remove first",
			"remove third",
			"send second now",
		]);

		// The keyboard left the list with the last one, and the rows of the others go.
		expect(application.count(ROW)).toBe(0);
		await press(application, "y");
		expect(application.value(PROMPT)).toBe("y");
	});

	test("follows the pointer to another place, and a press on it is no move", async () => {
		const application = await openList("Three messages");

		await application.drag(`text:${FIRST}`, { x: 0, y: 40 });
		await application.wait(REST);
		expect([asked(application), waiting(application)]).toEqual([
			["move first before third"],
			["Then", "Run", "images"],
		]);

		await application.drag("text:4 images", { x: 0, y: -300 });
		await application.wait(REST);
		expect(waiting(application)).toEqual(["images", "Then", "Run"]);

		// The caret is for the composer again.
		await press(application, "k");
		expect(application.value(PROMPT)).toBe("k");

		// Back at its place, it moved nowhere.
		await application.drag("text:4 images", { x: 0, y: 9 });
		await application.wait(REST);
		expect([asked(application).length, application.count(EDIT)]).toEqual([2, 0]);
	});

	test("stays where it was when Escape ends the move, or when a turn ends meanwhile", async () => {
		const application = await openList("Three messages");

		await application.dragAndHold(`text:${FIRST}`, { x: 0, y: 70 });
		await press(application, "escape");
		await application.drop();
		await application.wait(REST);
		expect([asked(application), waiting(application)]).toEqual([[], ["Run", "Then", "images"]]);

		await application.dragAndHold("text:4 images", { x: 0, y: -40 });
		await application.host.send("endTurn", "three");
		await application.drop();
		await application.wait(REST);
		expect([asked(application), waiting(application)]).toEqual([[], ["Then", "images"]]);
	});

	test("stays under the pointer when a turn ends during a press, and shows no message twice", async () => {
		const application = await openList("Twenty messages");
		const second = `${ROW} >> text:/^2[.] /`;
		const place = application.layout(second)?.y;

		await application.host.send("duringPress", { event: "endTurn", value: "many" });
		await application.dragAndHold(second, { x: 0, y: 0 });
		await application.wait(300);
		expect([application.layout(second)?.y, visible(application, "text:/^1[.] /")]).toEqual([place, 1]);

		await application.drop();
		await application.wait(REST);
		expect(application.count(ROW)).toBe(19);
		expect(application.layout(second)?.y).toBeLessThan(place ?? 0);

		await application.host.send("duringPress", { event: "endTurn", value: "many" });
		await application.press(`${ROW} >> text:/^3[.] /`);
		await application.wait(REST);
		expect(application.value(EDIT)?.slice(0, 2)).toBe("3.");
	});

	test("follows the queue again after a request folded it during a press", async () => {
		const application = await openList("Three messages");

		await application.host.send("duringPress", { event: "ask", value: "three" });
		await application.dragAndHold(`text:${FIRST}`, { x: 0, y: 0 });
		await application.wait(REST);
		await application.drop();
		await application.wait(REST);
		expect(application.count(ROW)).toBe(0);

		await application.host.send("leave", { session: "three", message: "second" });
		await application.press("role:button[Allow]");
		await application.wait(REST);
		expect(waiting(application)).toEqual(["Run", "images"]);
	});

	test("goes at once, which ends the turn and leaves the others waiting", async () => {
		const application = await openList("Three messages");

		await application.hover("text:4 images");
		await application.press("label:Stop and send");
		await application.wait(REST);

		expect([asked(application), waiting(application)]).toEqual([["send third now"], ["Run", "Then"]]);
		expect(application.shows(HEAD)).toBe(false);
	});

	test("shows that it goes until the turn before it ended, and one double press removes one", async () => {
		const application = await openList("Three messages");

		await application.host.send("hold", true);
		await application.hover("text:4 images");
		await application.press("label:Stop and send");
		expect(application.count("id:sendingQueued")).toBe(1);
		await application.host.send("hold", false);
		await application.wait(REST);
		expect(application.count("id:sendingQueued")).toBe(0);

		await application.hover(SECOND);
		await application.press("label:Remove");
		await application.press("label:Put back");
		expect([asked(application), application.value(PROMPT)]).toEqual([["send third now", "remove second"], ""]);
	});

	test("cannot be taken from the agent once it has it, and says so", async () => {
		const application = await openList("Three messages");

		await application.host.send("hold", true);
		await application.hover(`text:${FIRST}`);
		await application.press("label:Remove");
		await application.host.send("endTurn", "three");
		await application.host.send("hold", false);
		await application.wait(REST);

		expect(application.shows("id:queueProblem >> text:/The agent already has it/")).toBe(true);
		expect([application.count(`text:${FIRST}`), application.count(ROW)]).toEqual([1, 2]);
	});
});

describe("a queue with several messages", () => {
	const OTHERS = `${TOGGLE} >> text:+2`;

	/** The places from the top of the rows that have the button that sends. The row with the keyboard is drawn last. */
	const withButtons = (application: App) => {
		const heights = (selector: string) =>
			Array.from(
				{ length: application.count(selector) },
				(_, index) => application.layout(`${selector} >> nth=${index}`)?.y ?? 0,
			);

		return heights("label:Stop and send").map((button) => heights(ROW).filter((row) => row < button).length - 1);
	};

	test("shows the next one with the number of the others, and all of them after a press", async () => {
		const application = await openSession("Three messages");

		expect([waiting(application), application.shows(OTHERS)]).toEqual([["Run"], true]);
		expect(application.count("label:Show 2 more")).toBe(1);

		await application.press(TOGGLE);
		await application.wait(REST);
		expect([waiting(application), application.shows(OTHERS)]).toEqual([["Run", "Then", "images"], false]);

		await application.press("label:Show only the next one");
		await application.wait(REST);
		expect(waiting(application)).toEqual(["Run"]);

		// The caret is for the composer again.
		await press(application, "k");
		expect(application.value(PROMPT)).toBe("k");
	});

	test("gives the buttons to the row under the pointer or the keyboard, and to the next one without them", async () => {
		const application = await openList("Three messages");

		await application.hover("id:transcript");
		expect(withButtons(application)).toEqual([0]);

		await application.hover("text:4 images");
		expect(withButtons(application)).toEqual([2]);

		await application.hover("id:transcript");
		await press(application, "up", "up");
		await application.wait(REST);
		expect(withButtons(application)).toEqual([1]);
	});

	test("goes on with the next one as a turn ends, and closes once one is left", async () => {
		const closed = await openSession("Three messages");

		await closed.host.send("endTurn", "three");
		expect([waiting(closed), closed.shows(`${TOGGLE} >> text:+1`)]).toEqual([["Then"], true]);

		const application = await openList("Three messages");

		await application.host.send("endTurn", "three");
		expect(waiting(application)).toEqual(["Then", "images"]);
		await application.host.send("endTurn", "three");
		expect([waiting(application), application.count(TOGGLE)]).toEqual([["images"], 0]);

		await application.type(PROMPT, "next");
		await press(application, "enter");
		await application.wait(REST);
		expect(waiting(application)).toEqual(["images"]);
	});

	test("takes no press that was for the message before, whose place the next one has", async () => {
		const application = await openSession("Three messages");

		application.clock?.pause();
		await application.host.send("endTurn", "three");
		await application.press("label:Stop and send");
		await application.press("label:Remove");
		await application.press(SECOND);
		expect([asked(application), application.count(EDIT)]).toEqual([[], 0]);

		application.clock?.resume();
		await application.wait(REST);
		await application.press("label:Stop and send");
		await application.wait(REST);
		expect(asked(application)).toEqual(["send second now"]);
	});

	test("is closed again after another session was open", async () => {
		const application = await openList("Three messages");

		await application.press("text:One message >> nth=0");
		await application.press("text:Three messages >> nth=0");
		await application.wait(REST);
		expect(waiting(application)).toEqual(["Run"]);
	});

	test("shows the others when the keyboard goes to it or moves the next one", async () => {
		const application = await openSession("Three messages");

		await press(application, "up");
		await application.wait(REST);
		expect(waiting(application)).toEqual(["Run", "Then", "images"]);

		// Its row is one stop of Tab before the button that opens the others.
		await application.press(TOGGLE);
		await application.wait(REST);
		await press(application, "shift+tab", "shift+tab", "alt+down");
		await application.wait(REST);
		expect(waiting(application)).toEqual(["Then", "Run", "images"]);
	});

	test("says why it is paused without a press, and then only sends", async () => {
		const application = await openSession("Stopped by the person");

		expect(application.shows(`${HEAD} >> text:Queue paused: the agent did not finish.`)).toBe(true);
		expect([waiting(application), application.count(`${ROW} >> label:Send`)]).toEqual([["Run"], 1]);
	});

	test("has room for the text of the next one in a narrow window, until the pointer comes", async () => {
		const application = await openSession("Three messages", { width: 720, height: 480 });

		await application.hover("id:transcript");
		expect(withButtons(application)).toEqual([]);

		await application.hover(`text:${FIRST}`);
		expect(withButtons(application)).toEqual([0]);
	});
});

describe("a message that waits, on a phone", () => {
	const PHONE = { platform: "android", width: 393, height: 852 } as const;
	const PUT_BACK = "text:Put back";

	/** How far the finger goes, in points: enough to show the button, and more than half of the row. */
	const SHORT = { x: -80 };
	const LONG = { x: -300 };

	const openRow = async () => {
		const application = await openList("Three messages", PHONE);

		await application.drag(FIRST, SHORT);
		await application.wait(REST);

		return application;
	};

	test("goes away with the button behind it, and a press on what is left gives its text back", async () => {
		const application = await openRow();

		expect(waiting(application)).toEqual(["Run", "Then", "images"]);

		await application.press("id:removeQueued >> nth=0");
		await application.wait(REST);
		expect(application.shows(PUT_BACK)).toBe(true);
		expect(asked(application).join()).toContain("remove");

		await application.press(PUT_BACK);
		await application.wait(REST);
		expect(application.value(PROMPT)).toBe(FIRST);
		expect(waiting(application)).toEqual(["Then", "images"]);
	});

	test("goes away with a long swipe, and its row with it after a while", async () => {
		const application = await openList("Three messages", PHONE);

		await application.drag(FIRST, LONG);
		await application.wait(REST);
		expect(application.shows(PUT_BACK)).toBe(true);

		await application.wait(8000);
		expect(application.shows(PUT_BACK)).toBe(false);
		expect(waiting(application)).toEqual(["Then", "images"]);
	});

	test("only closes with a press while its button shows, and changes with the next one", async () => {
		const application = await openRow();

		await application.press(SECOND);
		await application.wait(REST);
		expect(application.shows(EDIT)).toBe(false);

		await application.press(SECOND);
		await application.wait(REST);
		expect(application.shows(EDIT)).toBe(true);
	});

	test("moves with a finger on its grip, and scrolls with one beside it", async () => {
		const application = await openList("Three messages", PHONE);

		await application.drag(FIRST, { x: 0, y: 50 });
		await application.wait(REST);
		expect(asked(application)).toEqual([]);

		await application.drag("id:grip >> nth=0", { x: 0, y: 50 });
		await application.wait(REST);
		expect(asked(application)).toEqual(["move first before third"]);
	});

	test("has in its menu what it can do now", () => {
		const names = (...actions: string[]) =>
			queueMenu({ actions: new Set(actions), sendNow: "Send now" }).map(({ items }) => items?.map(({ id }) => id));

		expect(names("remove", "moveUp", "change", "sendNow")).toEqual([["change", "sendNow"], ["moveUp"], ["remove"]]);

		// One that the agent of another session wrote.
		expect(names("sendNow", "moveDown")).toEqual([["sendNow"], ["moveDown"]]);
	});
});

describe("a paused queue", () => {
	for (const [title, text] of [
		["Stopped by the person", "Queue paused: the agent did not finish."],
		["After a restart of the host", "Queue paused: the host stopped."],
		["A damaged database", "Queue paused: the host cannot read the next message. Continue to try again, or remove it."],
		["A reason of a newer host", "The queue is paused."],
	])
		test(`says why, and goes on with one press: ${title}`, async () => {
			const application = await openList(title);
			const count = application.count(ROW);

			expect(application.shows(`${HEAD} >> text:${text}`)).toBe(true);
			await application.press("role:button[Continue]");
			await application.wait(REST);

			expect([asked(application), application.shows(HEAD)]).toEqual([["continue"], false]);
			expect(application.count(ROW)).toBe(count - 1);
		});

	test("goes on after the person picked a model that takes the images, and says so until then", async () => {
		const application = await openList("A model without images");
		const reason = "This model does not take images. Choose another model, or remove the images.";

		expect(application.shows(`${HEAD} >> text:/this model does not take the next images/`)).toBe(true);
		await application.press("role:button[Continue]");
		await application.wait(REST);
		expect(application.shows(`id:queueProblem >> text:Jade could not continue the queue. ${reason}`)).toBe(true);
		expect(application.count(ROW)).toBe(2);

		await application.press("id:modelPicker");
		await application.press("role:radio[Opus 5.5]");
		await press(application, "escape");
		await application.press("role:button[Continue]");
		await application.wait(REST);
		expect([application.count(ROW), application.shows("id:queueProblem")]).toEqual([1, false]);
	});

	test("shows in the list of the sessions, also to a screen reader", async () => {
		const application = await openSession("One message");

		expect(application.count("id:pausedMark")).toBe(5);
		expect(application.shows("label:/^Stopped by the person, .*Queue paused/")).toBe(true);

		await application.host.send("failTurn", "one");
		expect(application.count("id:pausedMark")).toBe(6);
	});

	test("has its commands in the command center while there is something for them", async () => {
		const application = await openSession("After a restart of the host");
		const has = async (text: string) => {
			await press(application, "mod+k");
			await application.type("label:Search sessions and commands", "queue");
			const isThere = application.count(`role:option[${text}]`) === 1;
			await press(application, "escape", "escape");

			return isThere;
		};

		expect([await has("Continue the queue"), await has("Change the last queued message")]).toEqual([true, true]);

		await press(application, "mod+k");
		await application.type("label:Search sessions and commands", "continue the queue");
		await press(application, "enter");
		await application.wait(REST);

		expect([asked(application), await has("Continue the queue")]).toEqual([["continue"], false]);
		await press(application, "y");
		expect(application.value(PROMPT)).toBe("y");
	});
});

describe("a session that is slow or not there", () => {
	/** The application as it starts again with a change that was kept, before the host brings the session. */
	async function startWithChange(...written: string[]): Promise<App> {
		const before = await openList("Three messages");

		await before.type(PROMPT, "a draft");
		await before.press(`text:${FIRST}`);
		await press(before, ...written);

		const application = await open("./queues.tsx", { ...WINDOW, clock: {}, storage: before.storage() });

		await application.host.send("keepBack", true);
		await application.press("text:Three messages >> nth=0");
		await application.wait(REST);
		expect(application.value(EDIT)).toBe([FIRST, ...written].join(""));

		return application;
	}

	for (const platform of ["macos", "android"] as const)
		test(`shows no card without a message, also while the host has not brought the session: ${platform}`, async () => {
			const size = platform === "android" ? { width: 393, height: 852 } : {};
			const application = await open("./queues.tsx", { ...WINDOW, ...size, platform, clock: {} });

			await application.host.send("keepBack", true);
			await application.press("text:No message >> nth=0");
			await application.wait(REST);
			expect(application.layout("id:queue")?.height ?? 0).toBe(0);

			await application.host.send("keepBack", false);
			await application.wait(REST);
			expect(application.layout("id:queue")?.height ?? 0).toBe(0);
		});

	test("saves a change that was kept once, after the host brought its message", async () => {
		const application = await startWithChange("k");

		await press(application, "enter");
		await application.wait(REST);
		expect([asked(application), application.enabled("id:send")]).toEqual([[], false]);
		expect(application.value(EDIT)).toBe(`${FIRST}k`);

		await application.host.send("keepBack", false);
		await application.wait(REST);
		await press(application, "enter", "enter");
		await application.wait(REST);
		expect(asked(application)).toEqual([`change first to ${FIRST}k with 0`]);
		expect([application.value(PROMPT), waiting(application)]).toEqual(["a draft", ["Run"]]);
	});

	test("asks before a change goes only when the person wrote something, also before its message is there", async () => {
		const untouched = await startWithChange();

		untouched.onDialog(() => "Keep my text");
		await press(untouched, "escape");
		expect([untouched.dialogs().length, untouched.count(EDIT), untouched.value(PROMPT)]).toEqual([0, 0, "a draft"]);

		const changed = await startWithChange("k");

		changed.onDialog(() => "Keep my text");
		await press(changed, "escape");
		expect([changed.dialogs().length, changed.value(EDIT)]).toEqual([1, `${FIRST}k`]);
	});

	test("keeps a text that Return came too early for, and sends it with the next one", async () => {
		const application = await openList("Three messages");

		await application.press(`text:${FIRST}`);
		await press(application, "k");
		application.clock?.pause();
		await application.host.send("endTurn", "three");
		await press(application, "enter", "l", "enter");
		expect([asked(application), application.value(EDIT)]).toEqual([[], `${FIRST}kl`]);

		application.clock?.resume();
		await application.wait(REST);
		await press(application, "enter");
		await application.wait(REST);
		expect(asked(application)).toEqual([`send ${FIRST}kl`]);
	});

	test("sends a late change once, also when another session was open while the host was slow", async () => {
		const application = await openList("Three messages");

		await application.press(`text:${FIRST}`);
		await press(application, "k");
		await application.host.send("endTurn", "three");
		await application.wait(REST);
		await application.host.send("hold", true);
		await press(application, "enter");
		await application.press("text:One message >> nth=0");
		await application.press("text:Three messages >> nth=0");
		await application.wait(REST);
		await press(application, "enter");
		await application.host.send("hold", false);
		await application.wait(REST);
		expect(asked(application)).toEqual([`send ${FIRST}k`]);
		expect([application.count(EDIT), application.value(PROMPT)]).toEqual([0, ""]);
	});

	test("keeps what the person takes out of a change while that is saved", async () => {
		const application = await openList("Three messages");

		await application.press(SECOND);
		await application.wait(REST);
		await press(application, "k");
		await application.host.send("hold", true);
		await press(application, "enter");
		await application.press("label:Remove Image 1 of 2");
		await application.host.send("hold", false);
		await application.wait(REST);
		expect(application.count("id:draftImage")).toBe(1);

		await press(application, "enter");
		await application.wait(REST);
		expect(asked(application).map((call) => call.slice(-6))).toEqual(["with 2", "with 1"]);
	});

	test("gives a removed message back while the host is away, with every image", async () => {
		const application = await openList("Three messages");

		await application.hover("text:4 images");
		await application.press("label:Remove");
		await application.wait(REST);
		await application.host.send("failing", { reason: "hostAway" });
		await application.press("label:Put back");
		await application.wait(REST);
		expect([application.count("id:draftImage"), waiting(application)]).toEqual([4, ["Run", "Then"]]);
	});

	test("says which image of a removed message did not come back, and has its text", async () => {
		const application = await open("./queues.tsx", { ...WINDOW, clock: {} });

		await application.host.send("losing", true);
		await application.press("text:Three messages >> nth=0");
		await application.wait(REST);
		await application.press(TOGGLE);
		await application.hover(SECOND);
		await application.press("label:Remove");
		await application.wait(REST);
		await application.press("label:Put back");
		await application.wait(REST);
		expect([application.value(PROMPT)?.slice(0, 4), application.count("id:draftImage")]).toEqual(["Then", 0]);
		expect(application.shows("text:/^The host does not have Image 1 of the message any more/")).toBe(true);
	});

	test("sends a message that was put back only with its images", async () => {
		const application = await openList("Three messages");

		await application.hover(SECOND);
		await application.press("label:Remove");
		await application.wait(REST);
		await application.host.send("hold", true);
		await application.press("label:Put back");
		await press(application, "enter");
		expect(asked(application)).toEqual(["remove second"]);
		expect(application.value(PROMPT)?.slice(0, 4)).toBe("Then");

		await application.host.send("hold", false);
		await application.wait(REST);
		expect(application.count("id:draftImage")).toBe(2);
	});

	test("keeps the row of a removed message when the person keeps the change in the field", async () => {
		const application = await openList("Three messages");
		application.onDialog(() => "Keep my text");

		await application.press(`text:${FIRST}`);
		await application.wait(REST);
		await press(application, "k");
		await application.hover(SECOND);
		await application.press("label:Remove");
		await application.wait(REST);
		await application.press("label:Put back");
		await application.wait(REST);
		expect([application.value(EDIT), waiting(application)]).toEqual([`${FIRST}k`, ["Run", "Then", "images"]]);
		expect(application.shows("label:Put back")).toBe(true);
	});

	test("lets go of a row that the pointer holds as the session goes, and is as before when it is back", async () => {
		const application = await openList("Three messages");

		await application.dragAndHold(`text:${FIRST}`, { x: 0, y: 70 });
		await application.host.send("keepBack", true);
		await application.drop();
		await application.wait(REST);
		await application.host.send("keepBack", false);
		await application.wait(REST);
		expect([asked(application), waiting(application)]).toEqual([[], ["Run", "Then", "images"]]);

		// The rows take a press and another move.
		await application.press(`text:${FIRST}`);
		expect(application.value(EDIT)).toBe(FIRST);
		await press(application, "escape");
		await application.drag("text:4 images", { x: 0, y: -300 });
		await application.wait(REST);
		expect(asked(application)).toEqual(["move third before first"]);
	});

	test("takes a press on a row after a turn ended while the pointer held another one", async () => {
		const application = await openList("Three messages");

		await application.dragAndHold("text:4 images", { x: 0, y: -40 });
		await application.host.send("endTurn", "three");
		await application.drop();
		await application.wait(REST);
		await application.press(SECOND);
		expect(application.value(EDIT)?.slice(0, 4)).toBe("Then");
	});

	test("leaves the keyboard where the person took it while the host was slow", async () => {
		const application = await openList("Three messages");

		await application.host.send("hold", true);
		await press(application, "up", "mod+enter", "down", "a");
		expect(application.value(PROMPT)).toBe("a");
		await application.host.send("hold", false);
		await application.wait(REST);
		await press(application, "b");
		expect(application.value(PROMPT)).toBe("ab");
	});

	test("says where a message is only after it moved", async () => {
		const said: string[] = [];
		const application = await openList("Three messages", {
			modules: { nsh: { announce: (text: string) => void said.push(text) } },
		});

		await press(application, "up");
		await application.host.send("failing", { reason: "hostAway" });
		await press(application, "alt+up");
		await application.wait(REST);
		expect(said.filter((text) => text.startsWith("Moved"))).toEqual([]);
	});
});

test("says once that a message waits, that the queue pauses and that it goes on", async () => {
	const said: string[] = [];
	const application = await openSession("One message", {
		modules: { nsh: { announce: (text: string) => void said.push(text) } },
	});

	const heard = () => said.splice(0).filter((text) => /queue/i.test(text));
	expect(heard()).toEqual([]);

	await application.type(PROMPT, "next");
	await press(application, "enter");
	expect(heard()).toEqual(["Message queued. In the queue: 2"]);

	await application.host.send("failTurn", "one");
	expect(heard()).toEqual(["Queue paused: the agent did not finish."]);

	await application.press("role:button[Continue]");
	expect(heard()).toEqual(["The queue goes on"]);

	await application.host.send("endTurn", "one");
	expect(heard()).toEqual([]);
});

for (const { width, height } of [
	{ width: 720, height: 480 },
	{ width: 1200, height: 780 },
])
	describe(`in a window of ${width} by ${height}`, () => {
		test("folds under the card of a request, whose answers stay in sight", async () => {
			const application = await openSession("A request over the queue", { width, height });
			const edges = (selector: string) => {
				const place = application.layout(selector);

				if (!place) throw new Error(`${selector} is not there`);

				return { top: place.y, bottom: place.y + place.height };
			};

			expect([application.count(ROW), application.shows("3 queued messages")]).toEqual([0, true]);

			// The command of this request is long, and needs all of the smallest window.
			const hasRoom = height > 480;
			expect(application.enabled("label:Show the queued messages")).toBe(hasRoom);

			if (hasRoom) await application.press("label:Show the queued messages");
			await application.wait(REST);
			expect(application.count(ROW)).toBe(hasRoom ? 3 : 0);
			expect(application.layout("role:button[Allow]")?.clipped).toBe(false);
			expect(edges("id:request").bottom).toBeLessThanOrEqual(edges("id:queue").top + 1);
			expect(edges("id:request").top).toBeGreaterThanOrEqual(edges("id:transcript").top);

			await application.press("role:button[Allow]");
			await application.wait(1000);
			expect([application.count("id:request"), application.shows(HEAD), application.count(ROW)]).toEqual([0, false, 1]);

			await application.press(`text:${FIRST}`);
			expect(application.value(EDIT)).toBe(FIRST);
		});

		test("has all of 20 messages in reach, and leaves room for the transcript", async () => {
			const application = await openList("Twenty messages", { width, height });
			const queue = application.layout("id:queue");
			const field = application.layout("id:composer");

			expect(queue?.y).toBeGreaterThan(120);

			// It ends behind the field, whose corners are round.
			expect((queue?.y ?? 0) + (queue?.height ?? 0)).toBe((field?.y ?? 0) + 20);

			await press(application, "up");
			await application.wait(REST);
			expect(application.layout("text:/^20[.]/")?.clipped).toBe(false);
			await press(application, "home");
			await application.wait(REST);
			expect(application.layout("text:/^1[.]/")?.clipped).toBe(false);
		});
	});
