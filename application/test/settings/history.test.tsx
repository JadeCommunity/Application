import type { App, OpenOptions } from "nsh/test";

import { describe, expect, open, test } from "nsh/test";

const DESKTOP: OpenOptions = { platform: "macos", width: 1200, height: 780 };

const SETTINGS = "id:settings >> ";
const BUTTON = `${SETTINGS}role:group[Back and forward] >> role:button`;

/** Opens the settings, and then the page or the plugin of each title. */
async function openAfter(titles: readonly string[], options?: OpenOptions): Promise<App> {
	const application = await open("./plugins-window.tsx", { ...DESKTOP, ...options });

	await application.keyboard.press("mod+,");
	for (const title of titles) await go(application, title);

	return application;
}

/** Opens a page from the list, or a plugin from its row. */
async function go(application: App, title: string) {
	const tab = `role:tab[${title}]`;

	await application.press(application.count(tab) > 0 ? tab : `id:settings >> role:tabpanel >> text:${title} >> nth=0`);
}

/** What each button of the settings says, or nothing for one that is dimmed. */
function steps(application: App): (string | undefined)[] {
	return [0, 1].map((index) => {
		const button = application.accessibility(`${BUTTON} >> nth=${index}`);

		return button?.disabled ? undefined : button?.name;
	});
}

const path = (application: App) => application.texts(`${SETTINGS}id:panelHeader`).join("");

describe("the ways back and forward in the settings", () => {
	const ways: [string, (application: App, direction: "back" | "forward") => Promise<void>][] = [
		["the buttons", (application, direction) => application.press(`${BUTTON} >> nth=${direction === "back" ? 0 : 1}`)],
		["the keys", (application, direction) => application.keyboard.press(direction === "back" ? "mod+[" : "mod+]")],
		["the mouse", (application, direction) => application.press("role:tabpanel", { button: direction })],
	];

	for (const [way, step] of ways)
		test(`goes through the pages with ${way}, and leaves the main window as it is`, async () => {
			const application = await openAfter(["Language", "Plugins", "Pi"]);
			expect([path(application), ...steps(application)]).toEqual(["Settings/Plugins/Pi", "Back to Plugins", undefined]);

			await step(application, "back");
			await step(application, "back");
			expect([path(application), ...steps(application)]).toEqual([
				"Settings/Language",
				"Back to Appearance",
				"Forward to Plugins",
			]);

			await step(application, "forward");
			await step(application, "forward");
			expect(path(application)).toBe("Settings/Plugins/Pi");
			expect(application.window("settings").state()?.focused).toBe(true);
		});
});

test("stands at the same place in both windows", async () => {
	const application = await openAfter([]);
	const places = (index: number) =>
		[0, 1].map((window) =>
			application.layout(`role:group[Back and forward] >> nth=${window} >> role:button >> nth=${index}`),
		);

	for (const index of [0, 1]) {
		const [main, settings] = places(index);
		expect(settings).toEqual(main);
	}
});

test("goes up with the parts of the path, which is a step back when the person came from there", async () => {
	const application = await openAfter(["Plugins", "Pi"]);

	await application.press("role:link[Plugins]");
	expect([path(application), ...steps(application)]).toEqual([
		"Settings/Plugins",
		"Back to Appearance",
		"Forward to Pi",
	]);

	// The search leads to a plugin without its list.
	await go(application, "Appearance");
	await application.type("label:Search settings", "telemetry");
	await application.keyboard.press("enter");
	expect(path(application)).toBe("Settings/Plugins/Assistant");
	await application.press("role:link[Plugins]");
	expect(steps(application)).toEqual(["Back to Assistant", undefined]);
});

test("draws no other way back, and none to the settings themselves", async () => {
	const application = await openAfter(["Plugins", "Pi"]);

	expect(application.count("role:link")).toBe(1);
	expect(application.count(`${SETTINGS}label:Back to Plugins`)).toBe(1);
});

test("comes back to the place in the page where the person was, and opens a page from the list at its start", async () => {
	const application = await openAfter(["Plugins", "Claude Code"], { height: 480, width: 720 });
	const top = () => application.layout("text:Agent")?.y;
	const start = top();

	await application.scroll(`${SETTINGS}label:Program`, 200);
	const left = top();
	expect(left).toBeLessThan(start ?? 0);

	await application.keyboard.press("mod+[");
	await application.keyboard.press("mod+]");
	expect(top()).toBe(left);

	await application.keyboard.press("mod+[");
	await go(application, "Claude Code");
	expect(top()).toBe(start);
});

test("forgets the pages when the settings close", async () => {
	const application = await openAfter(["Language", "Plugins"]);

	await application.window("settings").pressClose();
	await application.keyboard.press("mod+,");
	expect([path(application), ...steps(application)]).toEqual(["Settings/Appearance", undefined, undefined]);
});

test("counts a page that something else opens, such as a link", async () => {
	const application = await openAfter(["Language"]);

	await application.openWithUrl("jade://settings/plugins");
	expect([path(application), ...steps(application)]).toEqual(["Settings/Plugins", "Back to Language", undefined]);
});

test("passes over a plugin that is gone", async () => {
	const application = await open("./window.tsx", DESKTOP);

	await application.host.send("page", undefined);
	await application.keyboard.press("mod+,");
	await application.press("role:tab[Weather]");
	await application.press("role:tab[Language]");
	expect(steps(application)).toEqual(["Back to Weather", undefined]);

	await application.host.send("remove", undefined);
	expect(steps(application)).toEqual(["Back to Appearance", undefined]);
});

describe("the keyboard", () => {
	test("moves to the row that led to the page, and forward to the link that leads up again", async () => {
		const application = await openAfter([]);

		// To the page of the plugins in the list, and to the second row in it.
		for (const key of ["down", "down", "down", "tab", "tab", "enter"]) await application.keyboard.press(key);

		expect(path(application)).toBe("Settings/Plugins/Pi");

		await application.keyboard.press("mod+[");
		await application.keyboard.press("enter");
		expect(path(application)).toBe("Settings/Plugins/Pi");

		await application.keyboard.press("enter");
		expect(path(application)).toBe("Settings/Plugins");
	});

	test("stays on the marked page of the list", async () => {
		const application = await openAfter([]);

		await application.keyboard.press("down");
		await application.keyboard.press("down");
		expect(path(application)).toBe("Settings/Notifications");

		await application.keyboard.press("mod+[");
		await application.keyboard.press("mod+[");
		await application.keyboard.press("down");
		expect(path(application)).toBe("Settings/Language");

		// It leaves the list as before.
		await application.keyboard.press("tab");
		await application.keyboard.press("down");
		expect(path(application)).toBe("Settings/Language");
	});

	test("loses no arrow that comes right after a step back", async () => {
		const application = await openAfter([]);
		const press = async (...keys: string[]) => {
			for (const key of keys) await application.keyboard.press(key);
		};

		for (let round = 0; round < 20; round += 1) {
			await press("down", "down", "mod+[", "down");
			expect([round, path(application)]).toEqual([round, "Settings/Notifications"]);

			await press("mod+[", "mod+[");
			expect([round, path(application)]).toEqual([round, "Settings/Appearance"]);
		}
	});

	test("goes from a button that the keys dim to the other one", async () => {
		const application = await openAfter(["Language"]);

		// Back, which is before the search.
		await application.press("label:Search settings");
		await application.keyboard.press("shift+tab");
		await application.keyboard.press("mod+[");
		expect([path(application), ...steps(application)]).toEqual([
			"Settings/Appearance",
			undefined,
			"Forward to Language",
		]);

		await application.keyboard.press("enter");
		expect([path(application), ...steps(application)]).toEqual(["Settings/Language", "Back to Appearance", undefined]);

		await application.keyboard.press("enter");
		expect(path(application)).toBe("Settings/Appearance");
	});

	test("goes from a page to the list when nothing in the next one leads back", async () => {
		const application = await openAfter([]);

		for (const key of ["down", "tab", "mod+["]) await application.keyboard.press(key);
		expect(path(application)).toBe("Settings/Appearance");

		await application.keyboard.press("down");
		expect(path(application)).toBe("Settings/Language");
	});
});
