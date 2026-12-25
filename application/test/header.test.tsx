import type { App, OpenOptions } from "nsh/test";

import { expect, open, test } from "nsh/test";

import {
	PANEL_BORDER,
	PANEL_HEADER_HEIGHT,
	PANEL_HEADER_MIDDLE,
	SIDE_TITLE_BAR_HEIGHT,
} from "../src/components/molecules/panel-header/measures";

const WINDOW: OpenOptions = { platform: "macos", width: 1200, height: 780 };

/** The view that draws the header of the conversation, and that of the settings in their window. */
const HEADER = "id:panelHeader";

function middle(application: App, selector: string): number | undefined {
	const frame = application.layout(selector);

	return frame ? frame.y + frame.height / 2 : undefined;
}

function middles(application: App, ...selectors: string[]) {
	return selectors.map((selector) => [selector, middle(application, selector)]);
}

/** The same middle for each of them, as `middles` gives it. */
function onLine(line: number | undefined, ...selectors: string[]) {
	return selectors.map((selector) => [selector, line]);
}

test("ends the header of the conversation at one height from the edge of the panel", async () => {
	const application = await open("./views/window.tsx", WINDOW);
	const header = application.layout(HEADER);

	expect((header?.height ?? 0) + PANEL_BORDER).toBe(PANEL_HEADER_HEIGHT);
	expect((header?.y ?? 0) - PANEL_BORDER + PANEL_HEADER_HEIGHT / 2).toBe(PANEL_HEADER_MIDDLE);
});

/** Where back and forward stand, from the left. */
const historyButtons = (application: App) =>
	[0, 1].map((index) => application.layout(`role:group[Back and forward] >> role:button >> nth=${index}`));

for (const [width, height] of [
	[1200, 780],
	[720, 480],
	[1920, 1200],
])
	test(`keeps both sides and the header on the line of the window's buttons at ${width} by ${height}`, async () => {
		const application = await open("./views/window.tsx", { ...WINDOW, width, height });
		const expectOnLine = (...selectors: string[]) =>
			expect(middles(application, ...selectors)).toEqual(onLine(PANEL_HEADER_MIDDLE, ...selectors));

		expectOnLine(
			"text:Default",
			"label:Back",
			"label:Forward",
			"label:Hide the sidebar",
			"text:/",
			"label:Show the panel",
		);

		const buttons = historyButtons(application);

		await application.press("Hide the sidebar");
		expectOnLine("label:Show the sidebar", "text:/", "label:Show the panel");

		// They stay where they are, clear of each other and of what is beside them.
		expect(historyButtons(application)).toEqual(buttons);
		const edges = [...buttons, application.layout("label:Show the sidebar"), application.layout("text:/")];

		for (const [index, edge] of edges.slice(1).entries())
			expect(edge?.x).toBeGreaterThanOrEqual((edges[index]?.x ?? 0) + (edges[index]?.width ?? 0));

		await application.press("Show the panel");
		await application.press("text:Files");
		expectOnLine("label:Show the sidebar", "text:/", "role:tab[Files]", "label:Open a view", "label:Hide the panel");

		// The smallest window has no room for both sides, so the panel closes as the sidebar opens.
		await application.press("Show the sidebar");
		expectOnLine("text:Default", "label:Hide the sidebar", "text:/");
		if (width > 720) expectOnLine("role:tab[Files]", "label:Hide the panel");
	});

test("cuts the name of the profile beside the buttons in the narrowest sidebar, and nothing else", async () => {
	const application = await open("./views/window.tsx", { ...WINDOW, width: 720, height: 480 });

	await application.drag("label:Resize the sidebar", { x: -80 });

	const name = application.layout("text:Default");
	const [, forward] = historyButtons(application);
	const hide = application.layout("label:Hide the sidebar");

	expect(name?.x).toBeGreaterThan((forward?.x ?? 0) + (forward?.width ?? 0));
	expect((name?.x ?? 0) + (name?.width ?? 0)).toBeLessThanOrEqual(hide?.x ?? 0);
	expect(hide).toMatchObject({ width: 28, clipped: false });
});

test("draws the settings with the header of the conversation, and their search under the line of the window's buttons", async () => {
	const application = await open("./views/window.tsx", WINDOW);

	await application.press("label:Settings");

	// Each of them is in the measures of its own window.
	const [conversation, settings] = [0, 1].map((index) => application.layout(`${HEADER} >> nth=${index}`));
	const search = application.layout("label:Search settings");

	expect([settings?.y, settings?.height]).toEqual([conversation?.y, conversation?.height]);
	expect(middle(application, "role:header[Appearance]")).toBe(PANEL_HEADER_MIDDLE);
	expect(search?.y).toBeGreaterThanOrEqual(SIDE_TITLE_BAR_HEIGHT);
	expect(application.count("role:header[Settings]")).toBe(0);
});
