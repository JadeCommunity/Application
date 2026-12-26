import type { ThemeKind } from "../../src/themes/theme";
import type { App } from "nsh/test";

import { describe, expect, open, test } from "nsh/test";

import { defaultThemes } from "../../src/themes/theme";
import { contrast, over } from "../colors";

const SURFACES = { panel: "background", card: "muted" } as const;

const RADIO = "id:panel >> role:radio";
const CHECKBOX = "id:panel >> role:checkbox";

function openLists(colorScheme: ThemeKind = "light", width = 1000, platform: "macos" | "ios" = "macos"): Promise<App> {
	return open("./segmented-lists.tsx", { platform, width, height: 620, colorScheme });
}

function styleOf(application: App, selector: string) {
	const style = application.viewStyle(selector);

	if (!style) throw new Error(`${selector} is not on screen.`);

	return style;
}

function placeOf(application: App, selector: string) {
	const layout = application.layout(selector);

	if (!layout) throw new Error(`${selector} is not on screen.`);

	return layout;
}

/** The radius of each corner of every item: top left, top right, bottom right, bottom left. */
const corners = (application: App, items: string) =>
	Array.from({ length: application.count(items) }, (_, index) =>
		styleOf(application, `${items} >> nth=${index}`).cornerRadii?.join(" "),
	);

const checked = (application: App, items: string) =>
	Array.from(
		{ length: application.count(items) },
		(_, index) => application.accessibility(`${items} >> nth=${index}`)?.checked === "true",
	);

const WHOLE = "16 16 16 16";
const FIRST = "16 16 4 4";
const MIDDLE = "4 4 4 4";
const LAST = "4 4 16 16";
const HOVERED = "12 12 12 12";

describe("an item on a phone", () => {
	const openItem = () => open("./told-again.tsx", { platform: "ios", width: 393, height: 852 });

	test("stays under a finger while its value is told again", async () => {
		const application = await openItem();

		await application.host.send("change");
		await application.host.send("change");
		expect(application.shows("made 1")).toBe(true);
	});

	test("answers a press also when it is the one that is taken", async () => {
		const application = await openItem();

		await application.press("text:Taken");
		expect(application.shows("pressed 1")).toBe(true);
	});
});

test("rounds the outer corners of the first and of the last item, with 2 points between two", async () => {
	const application = await openLists();
	await application.press(`${CHECKBOX} >> nth=2`);
	await application.hover("id:panel >> id:free");
	expect(corners(application, CHECKBOX)).toEqual([FIRST, MIDDLE, LAST]);

	const [first, second] = [0, 1].map((index) => placeOf(application, `${CHECKBOX} >> nth=${index}`));
	expect(second.y - first.y - first.height).toBe(2);
});

test("keeps the corners right as items come and go", async () => {
	const application = await openLists();
	await application.press(`${CHECKBOX} >> nth=2`);
	await application.hover("id:panel >> id:free");

	for (const [titles, expected] of [
		[["Accept"], [WHOLE]],
		[
			["Accept", "Plan"],
			[FIRST, LAST],
		],
		[
			["Ask first", "Accept", "Plan"],
			[FIRST, MIDDLE, LAST],
		],
		[
			["Ask first", "Accept"],
			[FIRST, LAST],
		],
	]) {
		await application.host.send("options", titles);
		expect(corners(application, CHECKBOX)).toEqual(expected);
	}
});

test("rounds a whole item under the pointer, with the keyboard and when it is selected", async () => {
	const application = await openLists();
	expect(corners(application, RADIO)).toEqual([WHOLE, MIDDLE, LAST]);

	await application.hover(`${RADIO} >> nth=1`);
	expect(corners(application, RADIO)).toEqual([WHOLE, HOVERED, LAST]);

	await application.hover(`${RADIO} >> nth=0`);
	expect(corners(application, RADIO)).toEqual([WHOLE, MIDDLE, LAST]);

	await application.keyboard.press("tab");
	await application.keyboard.press("tab");
	expect(corners(application, CHECKBOX)).toEqual([WHOLE, MIDDLE, WHOLE]);
});

for (const kind of ["light", "dark"] as const)
	for (const [surface, token] of Object.entries(SURFACES))
		test(`stands out from the ${surface} in the ${kind} theme, with texts that can be read`, async () => {
			const application = await openLists(kind);
			const { colors } = defaultThemes[kind];
			const item = (index: number) => `id:${surface} >> role:radio >> nth=${index}`;
			const fill = (index: number) =>
				over(styleOf(application, item(index)).backgroundColor ?? undefined, colors[token]);

			const rest = fill(1);
			expect(contrast(rest, colors[token])).toBeGreaterThan(1.13);
			expect(contrast(colors.tertiary, rest)).toBeGreaterThan(3);
			expect(contrast(colors["muted-foreground"], rest)).toBeGreaterThan(4.5);

			await application.hover(item(1));
			const hovered = fill(1);
			expect(contrast(hovered, colors[token])).toBeGreaterThan(contrast(rest, colors[token]));
			expect(contrast(colors["muted-foreground"], hovered)).toBeGreaterThan(4.5);

			// The selected item is the only one with the accent, and its detail is as strong as its title.
			const mint = styleOf(application, item(0)).backgroundColor;
			expect(mint?.slice(0, 7)).toBe(colors.primary);
			expect(styleOf(application, item(1)).backgroundColor?.slice(0, 7)).toBe(colors.foreground);
			expect(contrast(colors.primary, fill(0))).toBeGreaterThan(3);
			expect(application.spanStyle(`${item(0)} >> text:The agent waits`).color).toBe(`${colors.foreground}ff`);
		});

test("is one stop of the keyboard for a single choice, where the arrows pick", async () => {
	const application = await openLists();
	expect(checked(application, RADIO)).toEqual([true, false, false]);

	await application.keyboard.press("tab");
	await application.keyboard.press("down");
	expect(checked(application, RADIO)).toEqual([false, true, false]);

	await application.keyboard.press("up");
	await application.keyboard.press("up");
	expect(checked(application, RADIO)).toEqual([false, false, true]);

	await application.keyboard.press("tab");
	await application.keyboard.press("space");
	expect(checked(application, CHECKBOX)).toEqual([true, false, true]);
});

test("stops at each of several choices, and changes only the one with the keyboard", async () => {
	const application = await openLists();

	for (let stop = 0; stop < 3; stop += 1) await application.keyboard.press("tab");

	await application.keyboard.press("space");
	expect(checked(application, CHECKBOX)).toEqual([false, true, true]);

	await application.keyboard.press("tab");
	await application.keyboard.press("space");
	expect(checked(application, CHECKBOX)).toEqual([false, true, false]);
});

test("presses an item with Return and with the pointer, anywhere in it", async () => {
	const application = await openLists();

	// One stop for the single choice, three for the several, and one for the button of the first row.
	for (let stop = 0; stop < 6; stop += 1) await application.keyboard.press("tab");

	await application.keyboard.press("enter");
	expect(application.count("id:panel >> role:button[Plugins, Pressed 1]")).toBe(1);

	await application.press("id:panel >> text:Plugins");
	expect(application.count("id:panel >> role:button[Plugins, Pressed 2]")).toBe(1);
});

test("tells screen readers what each list and each item is", async () => {
	const application = await openLists();

	expect(application.count("role:radiogroup[One of panel] >> role:radio")).toBe(3);
	expect(application.count("role:group[Several of panel] >> role:checkbox")).toBe(3);
	expect(application.count("role:radio[Ask first The agent waits before each change.]")).toBe(2);

	// A row is no control of its own: only what it holds is one.
	expect(application.count("id:panel >> role:button")).toBe(2);
});

for (const [width, isBeside] of [
	[1100, true],
	[800, false],
] as const)
	test(`puts the control of a row ${isBeside ? "beside" : "under"} its texts in a list of ${width === 1100 ? "more" : "less"} than 448 points`, async () => {
		const application = await openLists("light", width);
		const texts = placeOf(application, "id:panel >> text:What is kept.");
		const control = placeOf(application, "id:panel >> role:button[Clear]");

		expect(control.y < texts.y + texts.height).toBe(isBeside);

		// An item that is pressed holds only a mark there, which stays beside.
		const title = placeOf(application, "id:panel >> text:Plugins");
		expect(control.x > title.x).toBe(isBeside);
	});

/** iOS moves no other corners: from uneven ones they start at 0, and to uneven ones they jump. */
test("has only corners that are alike on a phone, whose place in the list has the others", async () => {
	const application = await openLists("light", 393, "ios");

	expect(corners(application, RADIO)).toEqual([WHOLE, MIDDLE, MIDDLE]);

	await application.press(`${RADIO} >> nth=2`);
	expect(corners(application, RADIO)).toEqual([MIDDLE, MIDDLE, WHOLE]);
});
