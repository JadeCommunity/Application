import type { SentCommand } from "./window";
import type { AccessibilityNode, App } from "nsh/test";

import { expect, open, test } from "nsh/test";

const WINDOW = { platform: "macos", width: 1200, height: 780 } as const;

const GITHUB = { group: "GitHub", identifier: "github.open", label: "Open the pull request" };

function readable(node: AccessibilityNode | null): AccessibilityNode[] {
	return node === null ? [] : [node, ...node.children.flatMap(readable)];
}

/** The headings and the rows of the command center as screen readers name them, from the top, or nothing while it is closed. */
function rows(application: App): string[] {
	const top = ({ role, name }: AccessibilityNode) => application.layout(`role:${role}[${name}]`)?.y ?? 0;

	const dialog = readable(application.accessibility()).find((view) => view.role === "dialog") ?? null;

	// NSH reuses the views of the rows, so its tree does not keep their order.
	return readable(dialog)
		.filter((view) => view.role === "header" || view.role === "option")
		.sort((first, second) => top(first) - top(second))
		.map((view) => (view.role === "header" ? `# ${view.name}` : view.name));
}

async function type(application: App, text: string) {
	for (const key of text) await application.keyboard.press(key === " " ? "space" : key);
}

function register(application: App, command: SentCommand): Promise<void> {
	return application.host.send("register", command);
}

test("opens a session by its title, and gives the next keys to its composer", async () => {
	const application = await open("../../src/index.tsx", WINDOW);

	for (const field of ["Prompt", "Search sessions"]) {
		await application.press("text:Draw the shell on NSH >> nth=0");
		await application.type(field, "a");
		await application.keyboard.press("mod+k");
		await type(application, "recordings");
		expect(rows(application)).toEqual(["# Sessions", "Replay the recordings of Pi, Plugins, 2h"]);

		await application.keyboard.press("enter");
		expect(application.shows("Do both plugins give the same actions?")).toBe(true);
		expect(application.count("label:Command center")).toBe(0);

		await type(application, "ok");
		expect(application.value("Prompt")).toMatch(/ok$/);
		await application.clear("Search sessions");
	}

	// A press in the sidebar takes the focus from the composer that shows, and gives it to none.
	await application.press("text:Draw the shell on NSH");
	await type(application, "no");
	expect(application.value("Prompt")).toBe("a");
});

test("lists the sessions where the person is not, then the commands, and starts at the first", async () => {
	const application = await open("../../src/index.tsx", WINDOW);

	await application.press("Update the threat model");
	await application.keyboard.press("mod+k");
	expect(rows(application)).toEqual([
		"# Sessions",
		"Draw the shell on NSH, Application, Waiting for you",
		"Run plugins in JavaScript, Host, Working",
		"Replay the recordings of Pi, Plugins, 2h",
		"# Commands",
		"Hide the sidebar",
		"Open the settings",
		"New session",
	]);

	await application.keyboard.press("enter");
	expect(application.shows("The window has two parts:")).toBe(true);
});

test("puts the commands first once the person types, and starts at the first again", async () => {
	const application = await open("../../src/index.tsx", WINDOW);

	await application.keyboard.press("mod+k");
	await application.keyboard.press("down");
	await type(application, "s");
	expect(rows(application)).toEqual([
		"# Commands",
		"Hide the sidebar",
		"Open the settings",
		"New session",
		"# Sessions",
		"Draw the shell on NSH, Application, Open now",
		"Run plugins in JavaScript, Host, Working",
		"Replay the recordings of Pi, Plugins, 2h",
	]);

	await application.keyboard.press("enter");
	expect(application.count("label:Show the sidebar")).toBe(1);
});

test("clears the search with Escape, then closes, and gives the focus back to the field that had it", async () => {
	const application = await open("../../src/index.tsx", WINDOW);

	for (const field of ["Prompt", "Search sessions"]) {
		await application.type(field, "a");
		await application.keyboard.press("mod+k");
		await type(application, "volcano");
		expect(rows(application)).toEqual([]);
		expect(application.shows("No session or command has that name.")).toBe(true);

		await application.keyboard.press("escape");
		expect(application.value("Search sessions and commands")).toBe("");
		expect(rows(application)).toContain("Hide the sidebar");

		await application.keyboard.press("escape");
		expect(application.count("label:Command center")).toBe(0);

		await type(application, "b");
		expect(application.value(field)).toBe("ab");
	}
});

test("closes with the keys that open it and with a press beside it, and opens without the last search", async () => {
	const application = await open("../../src/index.tsx", WINDOW);

	await application.keyboard.press("mod+k");
	await type(application, "threat");
	await application.keyboard.press("mod+k");
	expect(application.count("label:Command center")).toBe(0);

	await application.keyboard.press("mod+k");
	expect(application.value("Search sessions and commands")).toBe("");
	expect(rows(application)).toHaveLength(8);

	await application.press("id:commandCenterBackdrop", { position: { x: 20, y: 700 } });
	expect(application.count("label:Command center")).toBe(0);
});

test("keeps the keyboard in its search while it is open", async () => {
	const application = await open("../../src/index.tsx", WINDOW);

	await application.keyboard.press("mod+k");

	for (const key of ["tab", "a", "shift+tab", "b"]) await application.keyboard.press(key);

	expect(application.value("Search sessions and commands")).toBe("ab");
});

test("hides and shows the sidebar with its keys, from a field and over the open command center", async () => {
	const application = await open("../../src/index.tsx", WINDOW);

	await application.type("Prompt", "a");
	await application.keyboard.press("mod+b");
	expect([application.count("label:Show the sidebar"), application.value("Prompt")]).toEqual([1, "a"]);

	await application.keyboard.press("mod+k");
	expect(application.shows("⌘B")).toBe(true);
	expect(rows(application)).toContain("Show the sidebar");

	await application.keyboard.press("mod+b");
	expect([application.count("label:Command center"), application.count("label:Hide the sidebar")]).toEqual([0, 1]);
});

for (const colorScheme of ["light", "dark"] as const)
	test(`draws the edge of the highlighted row only after a key moved it, in ${colorScheme}`, async () => {
		const application = await open("../../src/index.tsx", { ...WINDOW, colorScheme });
		const style = (row: string) => application.viewStyle(`role:option[${row}]`);
		const highlighted = (): [string, boolean] | undefined => {
			const [row] = rows(application).filter((name) => !name.startsWith("#") && style(name)?.backgroundColor);

			return row === undefined ? undefined : [row, style(row)?.borderColors?.[0] !== "#00000000"];
		};

		await application.keyboard.press("mod+k");
		expect(highlighted()).toEqual(["Run plugins in JavaScript, Host, Working", false]);

		await type(application, "s");
		expect(highlighted()).toEqual(["Hide the sidebar", false]);

		for (const [key, row] of [
			["down", "Open the settings"],
			["up", "Hide the sidebar"],
			["pagedown", "Replay the recordings of Pi, Plugins, 2h"],
			["pageup", "Hide the sidebar"],
		]) {
			await application.keyboard.press(key);
			expect(highlighted()).toEqual([row, true]);
		}

		// The pointer takes the edge away also from the row that has the highlight.
		await application.hover("text:Hide the sidebar");
		expect(highlighted()).toEqual(["Hide the sidebar", false]);

		await application.hover("text:New session");
		expect(highlighted()).toEqual(["New session", false]);

		// It stays there while the keys go away and come back.
		for (const [key, row] of [
			["up", "Open the settings"],
			["down", "New session"],
		]) {
			await application.keyboard.press(key);
			expect(highlighted()).toEqual([row, true]);
		}

		await type(application, "e");
		expect(highlighted()?.[1]).toBe(false);
	});

test("finds a session by its host", async () => {
	const application = await open("../../src/index.tsx", WINDOW);

	await application.keyboard.press("mod+k");
	await type(application, "build-server");
	expect(rows(application)).toEqual(["# Sessions", "Replay the recordings of Pi, Plugins, 2h"]);
});

test("finds the words in any order and without accents, and follows the language", async () => {
	const application = await open("../../src/index.tsx", { ...WINDOW, locale: "pt-BR" });

	await application.keyboard.press("mod+k");
	await type(application, "model docum");
	expect(rows(application)).toEqual(["# Sessões", "Update the threat model, Documentation, 1 dia"]);

	await application.keyboard.press("escape");
	await type(application, "sidebar esconder");
	expect(rows(application)).toEqual(["# Comandos", "Ocultar a barra lateral"]);

	await application.keyboard.press("escape");
	await type(application, "volcano");
	expect(application.shows("Nenhuma sessão ou comando tem esse nome.")).toBe(true);

	await application.setLocaleSettings({ languages: ["en-US"] });
	expect(application.shows("No session or command has that name.")).toBe(true);
});

test("goes back to the new session that a link started", async () => {
	const application = await open("../../src/index.tsx", {
		...WINDOW,
		urlScheme: "jade://new-session?project=Host&prompt=Fix%20it",
	});

	await application.keyboard.press("mod+k");
	await type(application, "threat");
	await application.keyboard.press("enter");
	expect(application.shows("This text came from a link")).toBe(false);

	await application.keyboard.press("mod+k");
	await type(application, "new");
	expect(rows(application).slice(0, 2)).toEqual(["# Commands", "New session"]);

	await application.keyboard.press("enter");
	expect(application.shows("This text came from a link")).toBe(true);
	expect(application.value("Prompt")).toBe("Fix it");
});

test("lists only the commands when there are no sessions", async () => {
	const application = await open("../without-sessions.tsx", WINDOW);

	await application.keyboard.press("mod+k");
	expect(rows(application)).toEqual(["# Commands", "Hide the sidebar", "Open the settings", "New session"]);
	expect(application.enabled("role:option[New session]")).toBe(false);
});

test("lists a registered command under its plugin, runs it by its row and its keys, and forgets it", async () => {
	const application = await open("./window.tsx", WINDOW);

	await register(application, { ...GITHUB, shortcut: "mod+shift+g" });
	await application.keyboard.press("mod+k");
	expect(rows(application).slice(-4)).toEqual(["Open the settings", "New session", "# GitHub", GITHUB.label]);
	expect(application.shows("⇧⌘G")).toBe(true);

	await type(application, "github pull");
	await application.keyboard.press("enter");
	expect(application.shows("Ran github.open")).toBe(true);

	await register(application, {
		...GITHUB,
		identifier: "github.close",
		label: "Close the pull request",
		shortcut: "mod+e",
	});

	await application.keyboard.press("mod+e");
	expect(application.shows("Ran github.close")).toBe(true);

	await application.host.send("remove", "github.open");
	await application.keyboard.press("mod+shift+g");
	expect(application.shows("Ran github.close")).toBe(true);

	await application.keyboard.press("mod+k");
	expect(rows(application)).not.toContain(GITHUB.label);
	expect(rows(application)).toContain("Close the pull request");
});

test("shows a command that cannot run now, and runs it neither by its row nor by its keys", async () => {
	const application = await open("./window.tsx", WINDOW);

	await register(application, { ...GITHUB, shortcut: "mod+e", unavailable: true });
	await application.keyboard.press("mod+e");
	await application.keyboard.press("mod+k");
	await type(application, "pull");
	expect(application.enabled(`role:option[${GITHUB.label}]`)).toBe(false);

	await application.keyboard.press("enter");
	expect([application.count("label:Command center"), application.shows("Ran github.open")]).toEqual([1, false]);
});

test("refuses a command whose identifier or keys are taken, or whose keys do not work", async () => {
	const application = await open("./window.tsx", WINDOW);

	await register(application, { ...GITHUB, shortcut: "mod+shift+g" });

	for (const [change, reason] of [
		[{ identifier: "github.open" }, "Error: There is already a command github.open."],
		[{ shortcut: "Shift+Mod+G" }, "Error: The keys ⇧⌘G of other already have a command."],
		[{ shortcut: "mod+b" }, "Error: The keys ⌘B of other already have a command."],
		[{ shortcut: "mod+k" }, "Error: The keys ⌘K of other already have a command."],
		[{ shortcut: "mod+q" }, 'TypeError: keymap.bind: "mod+q" cannot be bound: it quits the app'],
	] as const) {
		await register(application, { identifier: "other", label: "Another", ...change });
		expect(application.shows(`text:${reason}`)).toBe(true);
	}

	await application.keyboard.press("mod+k");
	expect(rows(application)).not.toContain("Another");
});

test("finds one session among 2,000, and says how many it does not show", async () => {
	const application = await open("./many-sessions.tsx", WINDOW);

	await application.keyboard.press("mod+k");
	expect(rows(application).slice(0, 4)).toEqual([
		"# Sessions, 5 of 2,000",
		"Draw a sessão de emparelhamento, session 700, Documentation, Waiting for you",
		"Draw a sessão de emparelhamento, session 1400, Documentation, Waiting for you",
		"Fix the shell, session 2, Host, 7m",
	]);

	expect(rows(application).slice(-4)).toEqual(["# Commands", "Hide the sidebar", "Open the settings", "New session"]);

	await type(application, "review");
	expect(application.shows("Sessions, 50 of 400")).toBe(true);

	await type(application, " 1996");
	await application.keyboard.press("enter");
	expect(application.shows("This is Review a sessão de emparelhamento, session 1996.")).toBe(true);
});
