import type { Theme, ThemeKind } from "../../src/themes/theme";
import type { App } from "nsh/test";

import { expect, open, test } from "nsh/test";

import { strengthen } from "../../src/themes/contrast";
import { defaultThemes, refusedTokens } from "../../src/themes/theme";

const { dark, light } = defaultThemes;

async function openWindow(colorScheme: ThemeKind): Promise<App> {
	const application = await open("./window.tsx", { platform: "macos", width: 1200, height: 780, colorScheme });

	// No turn runs in it, so there is a button that is off.
	await application.press("Update the threat model");

	return application;
}

/** What the window draws with the tokens `tertiary` and `muted`: the title of a group and the button that is off. */
function look(application: App) {
	return [application.spanStyle("text:Waiting for you").color, application.viewStyle("label:Send")?.backgroundColor];
}

test("draws the default theme of each appearance", async () => {
	expect(look(await openWindow("dark"))).toEqual([`${dark.colors.tertiary}ff`, `${dark.colors.muted}ff`]);
	expect(look(await openWindow("light"))).toEqual([`${light.colors.tertiary}ff`, `${light.colors.muted}ff`]);
});

test("draws the running window with another theme, in the appearance of its kind only", async () => {
	const application = await openWindow("dark");

	await application.host.send("theme", { ...dark, colors: { ...dark.colors, tertiary: "#c0a080", muted: "#302010" } });
	expect(look(application)).toEqual(["#c0a080ff", "#302010ff"]);

	await application.host.send("theme", light);
	expect(look(application)).toEqual(["#c0a080ff", "#302010ff"]);
});

test("refuses a theme with a missing or unreadable token and keeps the look", async () => {
	const application = await openWindow("dark");
	const { muted: _, ...withoutMuted } = dark.colors;
	const themes = [
		{ ...dark, colors: { ...withoutMuted, tertiary: "#c0a080" } },
		{ ...dark, colors: { ...dark.colors, muted: "no color", tertiary: "#c0a080" } },
	];

	for (const theme of themes) {
		expect(refusedTokens(theme)).toEqual(["muted"]);

		await application.host.send("theme", theme);
		expect(look(application)).toEqual([`${dark.colors.tertiary}ff`, `${dark.colors.muted}ff`]);
	}
});

test("draws stronger colors for a person who asks for more contrast, also with another theme, and goes back", async () => {
	const application = await openWindow("dark");
	const other: Theme = { ...dark, colors: { ...dark.colors, tertiary: "#806040" } };

	await application.host.send("contrast", true);
	expect(look(application)[0]).toBe(`${strengthen(dark).colors.tertiary}ff`);

	await application.host.send("theme", other);
	expect(look(application)[0]).toBe(`${strengthen(other).colors.tertiary}ff`);

	await application.host.send("contrast", false);
	expect(look(application)[0]).toBe("#806040ff");
});
