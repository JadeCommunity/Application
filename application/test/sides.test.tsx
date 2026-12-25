import type { App, LayoutTreeNode, OpenOptions } from "nsh/test";

import { expect, open, test } from "nsh/test";

const WINDOW_WIDTH = 1200;

/** The middle of a handle, a band of 9 points on the edge of its side. */
const HANDLE_MIDDLE = 4.5;

/** How long a side takes to close: with its motion, and with the fade in its place. */
const CLOSING_MILLISECONDS = 250;
const FADE_MILLISECONDS = 150;

/** The longest that a double click takes. */
const DOUBLE_CLICK_MILLISECONDS = 500;

/** Both sides of the window do the same, so every test here runs for each of them, on its own edge and widths. */
const SIDES = [
	{
		name: "sidebar",
		entry: "../src/samples.tsx",
		region: "sidebar",
		show: "Show the sidebar",
		hide: "Hide the sidebar",
		resize: "Resize the sidebar",
		shortcut: "mod+b",
		widen: "ctrl+cmd+right",
		narrow: "ctrl+cmd+left",
		firstWidth: 300,
		minimumWidth: 220,
		maximumWidth: 400,

		/** Where the pointer goes for a wider side. */
		direction: 1,

		/** Something in the side that is as wide as it, less `inset`. */
		content: "Search sessions",
		inset: 94,
	},
	{
		name: "panel",
		entry: "./views/window.tsx",
		region: "viewPanel",
		show: "Show the panel",
		hide: "Hide the panel",
		resize: "Resize the panel",
		shortcut: "mod+alt+b",
		widen: "ctrl+shift+cmd+left",
		narrow: "ctrl+shift+cmd+right",
		firstWidth: 440,
		minimumWidth: 320,

		// What the sidebar, the narrowest conversation and the lines of both handles leave.
		maximumWidth: WINDOW_WIDTH - 300 - 318 - 2,
		direction: -1,
		content: "Find a file",
		inset: 32,
	},
];

type Side = (typeof SIDES)[number];

/**
 * Opens the window with the side open. Its clock is that of the test, because a slow machine can take longer for a press
 * than a motion or a double click lasts.
 */
async function openWith(side: Side, options?: OpenOptions): Promise<App> {
	const application = await open(side.entry, {
		platform: "macos",
		width: WINDOW_WIDTH,
		height: 780,
		clock: {},
		...options,
	});

	if (side.name === "panel") {
		await application.press(side.show);
		await application.press("Files");
	}

	return application;
}

/** The region of the side, whose width moves as it opens and closes. */
function region(application: App, side: Side): LayoutTreeNode {
	const find = (nodes: LayoutTreeNode[]): LayoutTreeNode[] =>
		nodes.flatMap((node) => (node.testID === side.region ? [node] : find(node.children)));
	const [found] = find(application.layoutTree());

	return found;
}

function stands(application: App, side: Side): [number, boolean] {
	const { frame, hidden } = region(application, side);

	return [frame.width, hidden];
}

/** How far the line that resizes the side is from the edge of the side. The group leaves half a point between them. */
function lineOffset(application: App, side: Side): number {
	const { frame } = region(application, side);
	const line = (application.layout(`label:${side.resize}`)?.x ?? 0) + HANDLE_MIDDLE;

	return Math.abs(line - (side.direction === 1 ? frame.x + frame.width : frame.x));
}

/** Whether screen readers find a view with that label. */
function reads(application: App, label: string): boolean {
	const find = (node: ReturnType<App["accessibility"]>): boolean =>
		node !== null && ((node.label ?? node.name) === label || node.children.some(find));

	return find(application.accessibility());
}

/** Holds the edge of the side, and gives the function that moves it to where the side would have a width. */
async function holdEdge(application: App, side: Side): Promise<(width: number) => Promise<void>> {
	const start = region(application, side).frame.width;

	// The finger lands on the middle of the handle.
	await application.touch([{ id: 1, actions: [{ type: "down", target: `label:${side.resize}` }] }]);

	return (width) =>
		application.touch([
			{ id: 1, actions: [{ type: "move", position: { x: side.direction * (width - start) + HANDLE_MIDDLE, y: 300 } }] },
		]);
}

function releaseEdge(application: App): Promise<void> {
	return application.touch([{ id: 1, actions: [{ type: "up" }] }]);
}

for (const side of SIDES) {
	const { name, firstWidth, minimumWidth, maximumWidth } = side;
	const closingWidth = minimumWidth / 2;
	const edge = `label:${side.resize}`;

	test(`leaves the pointer, the keyboard and screen readers when the ${name} closes`, async () => {
		const application = await openWith(side);
		const parts = () => [side.content, side.resize].map((part) => reads(application, part));

		expect(parts()).toEqual([true, true]);

		await application.press(side.hide);
		await application.waitUntil(() => region(application, side).hidden);
		expect(parts()).toEqual([false, false]);
		await expect(application.type(side.content, "a")).rejects.toMatchObject({ code: "ERR_NSH_TEST_NOT_FOUND" });

		await application.press(side.show);
		expect(parts()).toEqual([true, true]);
	});

	test(`draws the closing ${name} until its motion ends, then hides it`, async () => {
		const application = await openWith(side);

		application.clock?.pause();
		await application.press(side.hide);
		expect(stands(application, side)).toEqual([0, false]);

		await application.clock?.runFor(CLOSING_MILLISECONDS - 50);
		expect(stands(application, side)).toEqual([0, false]);

		await application.clock?.runFor(50);
		expect(stands(application, side)).toEqual([0, true]);

		await application.press(side.show);
		expect(stands(application, side)).toEqual([firstWidth, false]);
	});

	test(`turns the ${name} back when it is shown again while it closes`, async () => {
		const application = await openWith(side);

		application.clock?.pause();
		await application.press(side.hide);
		await application.clock?.runFor(CLOSING_MILLISECONDS / 2);
		await application.press(side.show);
		await application.clock?.runFor(1000);
		expect(stands(application, side)).toEqual([firstWidth, false]);
	});

	test(`fades the ${name} where it is, then closes it, when the person asks for less motion`, async () => {
		const application = await openWith(side, { reducedMotion: true });

		application.clock?.pause();
		await application.press(side.hide);
		expect([...stands(application, side), application.viewStyle(`id:${side.region}`)?.opacity]).toEqual([
			firstWidth,
			false,
			0,
		]);

		await application.clock?.runFor(FADE_MILLISECONDS - 50);
		expect(stands(application, side)).toEqual([firstWidth, false]);

		await application.clock?.runFor(50);
		expect(stands(application, side)).toEqual([0, true]);
	});

	test(`keeps the width the person drags the ${name} to, within its limits, as it closes and opens`, async () => {
		const application = await openWith(side);
		const widths = () => [region(application, side).frame.width, application.layout(`label:${side.content}`)?.width];

		for (const [by, width] of [
			[400, maximumWidth],
			[minimumWidth - maximumWidth - 60, minimumWidth],
			[60, minimumWidth + 60],
		]) {
			await application.drag(edge, { x: side.direction * by });
			expect(widths()).toEqual([width, width - side.inset]);
		}

		await application.press(side.hide);
		expect(reads(application, side.resize)).toBe(false);

		await application.press(side.show);
		expect(widths()).toEqual([minimumWidth + 60, minimumWidth + 60 - side.inset]);
	});

	test(`returns the ${name} to its first width with a double click on its edge`, async () => {
		const application = await openWith(side);

		await application.drag(edge, { x: side.direction * 60 });
		expect(region(application, side).frame.width).toBe(firstWidth + 60);

		await application.press(edge);
		await application.press(edge);
		expect(region(application, side).frame.width).toBe(firstWidth);
	});

	for (const [moves, hand] of [
		[[1], "moves"],
		[[1, 0], "moves and comes back"],
	] as const)
		test(`keeps the line at the ${name} when the hand ${hand} in a double click`, async () => {
			const application = await openWith(side);

			await application.drag(edge, { x: side.direction * 60 });
			expect(lineOffset(application, side)).toBeLessThan(1);

			await application.press(edge);
			const moveEdge = await holdEdge(application, side);
			for (const move of moves) await moveEdge(firstWidth + 60 + move);
			await releaseEdge(application);
			expect(region(application, side).frame.width).toBe(firstWidth);
			expect(lineOffset(application, side)).toBeLessThan(1);

			// The next drag starts from there.
			await application.wait(DOUBLE_CLICK_MILLISECONDS);
			await application.drag(edge, { x: side.direction * 20 });
			expect(region(application, side).frame.width).toBe(firstWidth + 20);
			expect(lineOffset(application, side)).toBeLessThan(1);
		});

	test(`widens and narrows the ${name} by keyboard within its limits, and leaves the keyboard where it is`, async () => {
		const application = await openWith(side);
		const width = () => region(application, side).frame.width;
		await application.press("label:Prompt");

		for (const [key, expected] of [
			[side.widen, firstWidth + 20],
			[side.narrow, firstWidth],
			[side.narrow, firstWidth - 20],
		] as const) {
			await application.keyboard.press(key);
			expect([width(), lineOffset(application, side) < 1]).toEqual([expected, true]);
		}

		await application.keyboard.press("a");
		expect(application.value("Prompt")).toBe("a");

		for (const [key, limit] of [
			[side.widen, maximumWidth],
			[side.narrow, minimumWidth],
		] as const) {
			for (let step = 0; step < 14; step += 1) await application.keyboard.press(key);

			expect(stands(application, side)).toEqual([limit, false]);
			expect(lineOffset(application, side)).toBeLessThan(1);
		}

		// The edge still returns to the first width, and a drag goes on from there.
		await application.press(edge);
		await application.press(edge);
		expect(width()).toBe(firstWidth);
		await application.wait(DOUBLE_CLICK_MILLISECONDS);
		await application.drag(edge, { x: side.direction * 10 });
		await application.keyboard.press(side.widen);
		expect(width()).toBe(firstWidth + 30);
	});

	test(`says the last width of the ${name} once its keys rest`, async () => {
		const said: string[] = [];
		const application = await openWith(side, {
			modules: { nsh: { announce: (text: string) => void said.push(text) } },
		});

		await application.wait(500);
		said.length = 0;

		application.clock?.pause();
		for (const key of [side.widen, side.widen]) await application.keyboard.press(key);

		await application.clock?.runFor(500);
		expect(said).toEqual([`${name === "panel" ? "Panel" : "Sidebar"}: ${firstWidth + 40} points`]);
	});

	test(`offers the commands for the width of the ${name} only while it is open, and runs them from the command center`, async () => {
		const application = await openWith(side);
		const command = `role:option[Widen the ${name}]`;

		await application.keyboard.press("mod+k");
		await application.type("Search sessions and commands", `wider ${name}`);
		await application.press(command);
		expect(region(application, side).frame.width).toBe(firstWidth + 20);

		await application.keyboard.press(side.shortcut);
		await application.keyboard.press("mod+k");
		await application.type("Search sessions and commands", `wider ${name}`);
		expect(application.count(command)).toBe(0);
		await application.keyboard.press("mod+k");

		// Closed, its keys do nothing, and it opens at the width that they gave it.
		await application.keyboard.press(side.widen);
		expect(region(application, side).frame.width).toBe(0);
		await application.keyboard.press(side.shortcut);
		expect(stands(application, side)).toEqual([firstWidth + 20, false]);
	});

	test(`closes the ${name} at once while its edge is dragged past half of its minimum`, async () => {
		const application = await openWith(side);

		await application.dragAndHold(edge, { x: side.direction * (closingWidth + 10 - firstWidth) });
		expect(stands(application, side)).toEqual([minimumWidth, false]);

		await application.drop();
		await application.dragAndHold(edge, { x: side.direction * (closingWidth - 10 - minimumWidth) });
		expect(region(application, side).hidden).toBe(true);
		expect(region(application, side).frame.width).toBeLessThan(2);

		await application.drop();
		expect(region(application, side).frame.width).toBe(0);
		expect(reads(application, side.resize)).toBe(false);

		// The first drag chose the minimum, and the second one closed the side from there.
		await application.press(side.show);
		expect(stands(application, side)).toEqual([minimumWidth, false]);
	});

	test(`opens the ${name} at the width it had before a drag closed it`, async () => {
		const application = await openWith(side);

		await application.drag(edge, { x: side.direction * 80 });
		await application.drag(edge, { x: side.direction * (closingWidth - 50 - firstWidth - 80) });
		expect(region(application, side).hidden).toBe(true);

		await application.press(side.show);
		await application.wait(500);
		expect(stands(application, side)).toEqual([firstWidth + 80, false]);

		await application.press(edge);
		await application.press(edge);
		expect(stands(application, side)).toEqual([firstWidth, false]);
	});

	test(`follows the pointer however often the ${name} closes and opens in one drag`, async () => {
		const application = await openWith(side);
		const width = () => region(application, side).frame.width;

		const moveEdge = await holdEdge(application, side);

		for (const [pointer, expected] of [
			[minimumWidth + 10, minimumWidth + 10],
			[closingWidth + 50, minimumWidth],
		]) {
			await moveEdge(pointer);
			expect(width()).toBe(expected);
		}

		for (const beyond of [minimumWidth + 80, minimumWidth + 160]) {
			await moveEdge(closingWidth - 50);
			expect(region(application, side).hidden).toBe(true);
			expect(width()).toBeLessThan(2);

			for (const [pointer, expected] of [
				[closingWidth + 20, minimumWidth],
				[minimumWidth - 20, minimumWidth],
				[beyond, beyond],
				[maximumWidth + 100, maximumWidth],
				[beyond, beyond],
			]) {
				await moveEdge(pointer);
				expect(stands(application, side)).toEqual([expected, false]);
				expect(lineOffset(application, side)).toBeLessThan(1);
				expect(application.viewStyle(`id:${side.region}`)?.opacity).toBe(1);
			}
		}

		await releaseEdge(application);
		expect(width()).toBe(minimumWidth + 160);

		await application.press(side.hide);
		await application.waitUntil(() => region(application, side).hidden);
		await application.press(side.show);
		expect(width()).toBe(minimumWidth + 160);
	});

	for (const reducedMotion of [false, true])
		test(`hides and shows the ${name} at once with its keys, ${reducedMotion ? "with less" : "with"} motion`, async () => {
			const application = await openWith(side, { reducedMotion });

			await application.keyboard.press(side.shortcut);
			expect(stands(application, side)).toEqual([0, true]);

			await application.keyboard.press(side.shortcut);
			expect(stands(application, side)).toEqual([firstWidth, false]);
		});

	test(`moves the keyboard between the buttons of the ${name}, and leaves it alone elsewhere`, async () => {
		const application = await openWith(side);
		const open = () => reads(application, side.hide);

		await application.type(side.content, "a");
		await application.keyboard.press(side.shortcut);
		expect(open()).toBe(false);

		// The keyboard was in the side. Now it is on the button that shows the side, and then on the one that hides it.
		await application.keyboard.press("space");
		expect(open()).toBe(true);
		await application.keyboard.press("space");
		expect(open()).toBe(false);

		await application.press("label:Prompt");
		for (const key of ["a", side.shortcut, "b", side.shortcut, "c"]) await application.keyboard.press(key);
		expect([application.value("Prompt"), open()]).toEqual(["abc", false]);
	});

	test(`closes the ${name} with a second drag, after one that closed it and came back to where it started`, async () => {
		const application = await openWith(side);

		const moveEdge = await holdEdge(application, side);
		await moveEdge(closingWidth - 50);
		await moveEdge(firstWidth);
		await releaseEdge(application);
		expect(region(application, side).frame.width).toBe(firstWidth);

		const moveEdgeAgain = await holdEdge(application, side);
		await moveEdgeAgain(closingWidth - 50);
		await releaseEdge(application);
		await application.waitUntil(() => region(application, side).hidden);
		expect(region(application, side).frame.width).toBe(0);
		expect(reads(application, side.resize)).toBe(false);
	});

	test(`follows a drag that starts as soon as the button opens the ${name} again`, async () => {
		const application = await openWith(side);

		await application.drag(edge, { x: side.direction * (closingWidth - 50 - firstWidth) });
		await application.press(side.show);
		const moveEdge = await holdEdge(application, side);

		for (const [pointer, expected] of [
			[minimumWidth + 80, minimumWidth + 80],
			[closingWidth - 50, 0],
			[minimumWidth + 120, minimumWidth + 120],
		]) {
			await moveEdge(pointer);
			expect(Math.floor(region(application, side).frame.width / 2) * 2).toBe(expected);
		}

		await releaseEdge(application);
		expect(region(application, side).frame.width).toBe(minimumWidth + 120);
	});

	test(`leaves the ${name} open when a drag that started away from its edge ends over it`, async () => {
		const application = await openWith(side);
		const start = application.layout("text:/")?.x ?? 0;
		const end = side.direction === 1 ? 20 : WINDOW_WIDTH - 20;

		await application.drag("text:/", { x: end - start });
		expect(stands(application, side)).toEqual([firstWidth, false]);
	});
}

test("gives both sides by keyboard only the room that the conversation leaves", async () => {
	const [sidebar, panel] = SIDES;
	const application = await openWith(panel, { width: 960 });
	const widths = () => [sidebar, panel].map((side) => region(application, side).frame.width);
	const press = async (key: string) => {
		for (let step = 0; step < 12; step += 1) await application.keyboard.press(key);
	};

	// The panel gives way to the sidebar until it is at its narrowest, and then the conversation does.
	await press(sidebar.widen);
	expect(widths()).toEqual([320, 320]);

	await press(sidebar.narrow);
	await press(panel.widen);
	expect(widths()).toEqual([220, 420]);

	// The keys that find no room change nothing, also once there is some.
	await press(sidebar.widen);
	await application.setViewport(1400, 780);
	expect(widths()[0]).toBe(320);
});
