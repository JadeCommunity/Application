import type { App } from "nsh/test";

import { expect, open, test } from "nsh/test";

type WindowOptions = {
	width?: number;
	height?: number;
	colorScheme?: "light" | "dark";
};

function openWindow(options?: WindowOptions): Promise<App> {
	return open("./conversations.tsx", { platform: "macos", width: 1200, height: 780, ...options });
}

test("keeps the focus in the composer after Return and after the button, so that the next prompt can be typed", async () => {
	const application = await openWindow();

	await application.press("label:Prompt");
	for (const key of ["o", "n", "e", "enter", "t", "w", "o"]) await application.keyboard.press(key);

	expect([application.value("Prompt"), application.shows("one")]).toEqual(["two", true]);

	for (const key of ["tab", "space", "e", "n", "d"]) await application.keyboard.press(key);

	expect([application.value("Prompt"), application.shows("two")]).toEqual(["end", true]);
});

test("grows the composer with its text up to ten lines, and shrinks it after a message", async () => {
	const application = await openWindow();
	const height = () => application.layout("label:Prompt")?.height ?? 0;
	const lines = (count: number) => Array.from({ length: count }, (_, index) => `Line ${index + 1}`).join("\n");

	const oneLine = height();
	await application.paste("Prompt", { text: lines(4) });
	expect(application.value("Prompt")).toBe(lines(4));
	expect(height()).toBe(4 * oneLine);

	await application.clear("Prompt");
	await application.paste("Prompt", { text: lines(30) });
	expect(height()).toBe(10 * oneLine);
	expect(application.layout("label:Send")).toMatchObject({ clipped: false });

	await application.submit("Prompt");
	expect([application.value("Prompt"), height()]).toEqual(["", oneLine]);
	expect(application.shows(lines(30))).toBe(true);
});

test("starts a line with Shift+Return and sends all of them with Return", async () => {
	const application = await openWindow();

	await application.press("label:Prompt");
	for (const key of ["a", "shift+enter", "b"]) await application.keyboard.press(key);

	expect(application.value("Prompt")).toBe("a\nb");

	await application.keyboard.press("enter");
	expect([application.value("Prompt"), application.shows("a\nb")]).toEqual(["", true]);
});
