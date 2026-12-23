import type { App, OpenOptions } from "nsh/test";

import { expect, open, test } from "nsh/test";

import {
	PANEL_BORDER,
	PANEL_HEADER_HEIGHT,
	PANEL_HEADER_MIDDLE,
} from "../src/components/molecules/panel-header/measures";

const WINDOW: OpenOptions = { platform: "macos", width: 1200, height: 780 };

/** The view that draws the header of the conversation, and that of the settings while they are open. */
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

for (const [width, height] of [
	[1200, 780],
	[720, 480],
	[1920, 1200],
])
	test(`keeps both sides and the header on the line of the window's buttons at ${width} by ${height}`, async () => {
		const application = await open("./views/window.tsx", { ...WINDOW, width, height });
		const expectOnLine = (...selectors: string[]) =>
			expect(middles(application, ...selectors)).toEqual(onLine(PANEL_HEADER_MIDDLE, ...selectors));

		expectOnLine("text:Default", "label:Hide the sidebar", "text:/", "label:Show the panel");

		await application.press("Hide the sidebar");
		expectOnLine("label:Show the sidebar", "text:/", "label:Show the panel");

		await application.press("Show the panel");
		await application.press("text:Files");
		expectOnLine("label:Show the sidebar", "text:/", "role:tab[Files]", "label:Open a view", "label:Hide the panel");

		// The smallest window has no room for both sides, so the panel closes as the sidebar opens.
		await application.press("Show the sidebar");
		expectOnLine("text:Default", "label:Hide the sidebar", "text:/");
		if (width > 720) expectOnLine("role:tab[Files]", "label:Hide the panel");
	});

test("draws the settings with the header of the conversation, their title and the cross on its line", async () => {
	const application = await open("./views/window.tsx", WINDOW);

	await application.press("label:Settings");

	// The settings float over the conversation, so their header is the lower one.
	const [conversation, settings] = [0, 1]
		.map((index) => application.layout(`${HEADER} >> nth=${index}`))
		.toSorted((first, second) => (first?.y ?? 0) - (second?.y ?? 0));

	const close = application.layout("label:Close the settings");
	const line = (settings?.y ?? 0) - PANEL_BORDER + PANEL_HEADER_HEIGHT / 2;
	const parts = ["role:header[Settings]", "role:header[Appearance]", "label:Close the settings"];

	expect(settings?.height).toBe(conversation?.height);
	expect(middles(application, ...parts)).toEqual(onLine(line, ...parts));
	expect(close?.y).toBeGreaterThan(settings?.y ?? 0);
	expect((close?.y ?? 0) + (close?.height ?? 0)).toBeLessThan((settings?.y ?? 0) + (settings?.height ?? 0));
});
