import type { SentCommand } from "./window";
import type { CommandItem } from "nsh/base";
import type { AccessibilityNode, App } from "nsh/test";

import { expect, open, test } from "nsh/test";

import { listHeight } from "../../src/components/organisms/command-center/height";
import { defaultThemes } from "../../src/themes/theme";
import { contrast, over } from "../colors";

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
	const application = await open("../../src/samples.tsx", WINDOW);

	for (const field of ["Prompt", "Search sessions"]) {
		await application.press("text:Draw the shell on NSH >> nth=0");
		await application.type(field, "a");
		await application.keyboard.press("mod+k");
		await type(application, "recordings");
		expect(rows(application)).toEqual(["# Sessions", "Replay the recordings of Pi, Plugins, Settled, 2h"]);

		await application.keyboard.press("enter");
		expect(application.shows("Do both plugins give the same actions?")).toBe(true);
		expect(application.count("label:Command center")).toBe(0);

		await type(application, "ok");
		expect(application.value("Prompt")).toMatch(/ok$/);
		await application.clear("Search sessions");
	}

	// The session kept what was written in it, and nothing of what came later.
	await application.press("text:Draw the shell on NSH");
	expect(application.value("Prompt")).toBe("a");
});

test("lists the sessions where the person is not, then the commands, and starts at the first", async () => {
	const application = await open("../../src/samples.tsx", WINDOW);

	await application.press("Update the threat model");
	await application.keyboard.press("mod+k");
	expect(rows(application)).toEqual([
		"# Sessions",
		"Draw the shell on NSH, Application, Waiting, now",
		"Run plugins in JavaScript, Host, Working",
		"Replay the recordings of Pi, Plugins, Settled, 2h",
		"# Commands",
		"New session",
		"Add a project",
		"Settle the session",
		"Delete the session…",
		"Hide the sidebar",
		"Search sessions",
		"Open the settings",
		"Open the projects",
		"Open the plugins",
		"Back",
		"Forward",
		"Widen the sidebar",
		"Narrow the sidebar",
	]);

	await application.keyboard.press("enter");
	expect(application.shows("The window has two parts:")).toBe(true);
});

test("puts the commands first once the person types the name of one, and starts at the first again", async () => {
	const application = await open("../../src/samples.tsx", WINDOW);

	await application.keyboard.press("mod+k");
	await application.keyboard.press("down");
	await type(application, "s");
	expect(rows(application)).toEqual([
		"# Commands",
		"New session",
		"Settle the session when the agent is done",
		"Stop the agent",
		"Delete the session…",
		"Hide the sidebar",
		"Search sessions",
		"Open the settings",
		"Open the projects",
		"Open the plugins",
		"Widen the sidebar",
		"Narrow the sidebar",
		"Add a project",
		"Back",
		"Forward",
		"# Sessions",
		"Draw the shell on NSH, Application, Already open",
		"Run plugins in JavaScript, Host, Working",
		"Replay the recordings of Pi, Plugins, Settled, 2h",
	]);

	for (const key of ["down", "down", "down", "down", "enter"]) await application.keyboard.press(key);
	expect(application.count("label:Show the sidebar")).toBe(1);
});

test("puts the command whose name holds the words before one with them in its other words", async () => {
	const application = await open("../views/window.tsx", WINDOW);

	await application.press("Show the panel");
	await application.keyboard.press("mod+k");
	await type(application, "panel");
	expect(rows(application).slice(0, 5)).toEqual([
		"# Commands",
		"Hide the panel",
		"Widen the panel",
		"Narrow the panel",
		"Hide the sidebar",
	]);
});

test("puts the sessions first while only the other words of a command match", async () => {
	const application = await open("../../src/samples.tsx", WINDOW);

	for (const [search, session, command] of [
		["app", "Draw the shell on NSH, Application, Already open", "Open the settings"],
		["sh", "Draw the shell on NSH, Application, Already open", "Hide the sidebar"],
		["mode", "Update the threat model, Documentation, Active, 1d", "Open the settings"],
	]) {
		await application.keyboard.press("mod+k");
		await type(application, search);
		expect(rows(application)).toEqual(["# Sessions", session, "# Commands", command]);
		await application.keyboard.press("mod+k");
	}

	await application.keyboard.press("mod+k");
	await type(application, "mode");
	await application.keyboard.press("enter");
	expect(application.shows("Name the new repositories in the threat model.")).toBe(true);
});

test("finds New session by what it does, in both languages", async () => {
	for (const [locale, name, searches] of [
		["en-US", "New session", ["start", "create", "begin"]],
		["pt-BR", "Nova sessão", ["iniciar", "comecar", "criar", "start", "new session"]],
	] as const) {
		const application = await open("../../src/samples.tsx", { ...WINDOW, locale });

		for (const search of searches) {
			await application.keyboard.press("mod+k");
			await type(application, search);
			expect(rows(application).slice(1)).toEqual([name]);
			await application.keyboard.press("mod+k");
		}
	}
});

test("clears the search with Escape, then closes, and gives the focus back to the field that had it", async () => {
	const application = await open("../../src/samples.tsx", WINDOW);

	for (const field of ["Prompt", "Search sessions"]) {
		await application.type(field, "a");
		await application.keyboard.press("mod+k");
		await type(application, "volcano");
		expect(rows(application)).toEqual([]);
		expect(application.shows("No session or command matches “volcano”.")).toBe(true);

		await application.keyboard.press("escape");
		expect(application.value("Search sessions and commands")).toBe("");
		expect(rows(application)).toContain("Hide the sidebar");

		await application.keyboard.press("escape");
		expect(application.count("label:Command center")).toBe(0);

		await type(application, "b");
		expect(application.value(field)).toBe("ab");
	}
});

test("ends the list in the middle of a row when more follow, whatever its rows and the height of the window", () => {
	// From 522 points on, the list has all the height that it takes.
	for (let height = 480; height <= 530; height += 1)
		for (let sessions = 0; sessions <= 12; sessions += 1)
			for (let commands = 1; commands <= 12; commands += 1) {
				const items = Array.from({ length: sessions + commands }, (_, index): CommandItem => {
					return { id: String(index), label: "", group: index < sessions ? "Sessions" : "Commands" };
				});

				const middles = items.map((_, index) => 8 + 28 * (sessions > 0 && index >= sessions ? 2 : 1) + 36 * index + 18);
				const whole = middles[items.length - 1] + 18;
				const shown = listHeight(items, height);

				expect(shown).toBeLessThanOrEqual(Math.min(360, height - 162));

				if (shown !== whole) expect(middles).toContain(shown);
			}
});

for (const height of [480, 500, 520, 780])
	test(`shows half of the next row in a window ${height} points high, after each command that comes`, async () => {
		const application = await open("./window.tsx", { ...WINDOW, height });

		await application.keyboard.press("mod+k");

		for (let count = 0; count < 5; count += 1) {
			await register(application, { ...GITHUB, identifier: `github.${count}`, label: `Command ${count}` });

			const list = application.layout("role:listbox");
			const end = (list?.y ?? 0) + (list?.height ?? 0);
			const last = application.layout(`role:option[Command ${count}]`);
			const tops = Array.from(
				{ length: application.count("role:option") },
				(_, index) => application.layout(`role:option >> nth=${index}`)?.y,
			);

			expect(last?.y === end - 36 || tops.includes(end - 18)).toBe(true);

			// The space under the rows, the border of the dialog and the 24 points under it.
			expect(end).toBeLessThanOrEqual(height - 33);
		}
	});

test("closes with the keys that open it and with a press beside it, and opens without the last search", async () => {
	const application = await open("../../src/samples.tsx", WINDOW);

	await application.keyboard.press("mod+k");
	await type(application, "threat");
	await application.keyboard.press("mod+k");
	expect(application.count("label:Command center")).toBe(0);

	await application.keyboard.press("mod+k");
	expect(application.value("Search sessions and commands")).toBe("");
	expect(rows(application)).toHaveLength(19);

	await application.press("id:commandCenterBackdrop", { position: { x: 20, y: 700 } });
	expect(application.count("label:Command center")).toBe(0);
});

test("keeps the keyboard in its search while it is open", async () => {
	const application = await open("../../src/samples.tsx", WINDOW);

	await application.keyboard.press("mod+k");

	for (const key of ["tab", "a", "shift+tab", "b"]) await application.keyboard.press(key);

	expect(application.value("Search sessions and commands")).toBe("ab");
});

test("hides and shows the sidebar with its keys, from a field and over the open command center", async () => {
	const application = await open("../../src/samples.tsx", WINDOW);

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
	test(`fills the highlighted row and draws no edge around it, in ${colorScheme}`, async () => {
		const application = await open("../../src/samples.tsx", { ...WINDOW, colorScheme });
		const style = (row: string) => application.viewStyle(`role:option[${row}]`);
		const { colors } = defaultThemes[colorScheme];
		const { card } = colors;

		const expectHighlight = (row: string) => {
			const filled = rows(application).filter((name) => !name.startsWith("#") && style(name)?.backgroundColor);
			expect(filled).toEqual([row]);

			const fill = over(style(row)?.backgroundColor ?? undefined, card);
			expect(contrast(fill, card)).toBeGreaterThan(1.3);
			expect(contrast(colors["muted-foreground"], fill)).toBeGreaterThan(4.5);
			expect(style(row)?.borderColors).toBeUndefined();
		};

		await application.keyboard.press("mod+k");
		expectHighlight("Run plugins in JavaScript, Host, Working");

		await type(application, "s");
		expectHighlight("New session");

		for (const [key, row] of [
			["down", "Settle the session when the agent is done"],
			["up", "New session"],
			["pagedown", "Widen the sidebar"],
			["pageup", "New session"],
		]) {
			await application.keyboard.press(key);
			expectHighlight(row);
		}

		await application.hover("text:Open the settings");
		expectHighlight("Open the settings");

		await application.keyboard.press("up");
		expectHighlight("Search sessions");
	});

test("finds a session by its host, and names the host only when nothing else in the row explains it", async () => {
	const application = await open("../../src/samples.tsx", WINDOW);

	await application.keyboard.press("mod+k");
	await type(application, "pi");
	expect(rows(application)).toContain("Replay the recordings of Pi, Plugins, Settled, 2h");
	expect(application.shows("· build-server")).toBe(false);

	for (const words of ["build-server", "plugins build"]) {
		await application.keyboard.press("escape");
		await type(application, words);
		expect(rows(application)).toEqual([
			"# Sessions",
			"Replay the recordings of Pi, Plugins · build-server, Settled, 2h",
		]);

		expect(application.shows("· build-server")).toBe(true);
	}

	for (const _ of "build") await application.keyboard.press("backspace");
	expect(rows(application)).toContain("Replay the recordings of Pi, Plugins, Settled, 2h");
	expect(application.shows("· build-server")).toBe(false);
});

test("finds the words in any order and without accents, and follows the language", async () => {
	const application = await open("../../src/samples.tsx", { ...WINDOW, locale: "pt-BR" });

	await application.keyboard.press("mod+k");
	await type(application, "model docum");
	expect(rows(application)).toEqual(["# Sessões", "Update the threat model, Documentation, Ativa, 1 dia"]);

	await application.keyboard.press("escape");
	await type(application, "sidebar esconder");
	expect(rows(application)).toEqual(["# Comandos", "Ocultar a barra lateral"]);

	await application.keyboard.press("escape");
	await type(application, "volcano");
	expect(application.shows("Nenhuma sessão ou comando corresponde a “volcano”.")).toBe(true);

	await application.setLocaleSettings({ languages: ["en-US"] });
	expect(application.shows("No session or command matches “volcano”.")).toBe(true);
});

test("begins another new session beside the one that a link started", async () => {
	const application = await open("../../src/samples.tsx", {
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
	expect(application.shows("This text came from a link")).toBe(false);
	expect([application.value("Prompt"), application.count("text:Fix it")]).toEqual(["", 1]);
});

test("lists only the commands when there are no sessions", async () => {
	const application = await open("../without-sessions.tsx", WINDOW);

	await application.keyboard.press("mod+k");
	expect(rows(application)).toEqual([
		"# Commands",
		"New session",
		"Add a project",
		"Settle the session",
		"Hide the sidebar",
		"Search sessions",
		"Open the settings",
		"Open the projects",
		"Open the plugins",
		"Back",
		"Forward",
		"Widen the sidebar",
		"Narrow the sidebar",
	]);

	expect(application.enabled("role:option[New session]")).toBe(true);
	expect(application.enabled("role:option[Settle the session]")).toBe(false);
});

/** The list draws only the rows near what shows, and those of plugins are the last ones. */
async function goToEnd(application: App) {
	for (const key of ["pagedown", "pagedown"]) await application.keyboard.press(key);
}

test("lists a registered command under its plugin, runs it by its row and its keys, and forgets it", async () => {
	const application = await open("./window.tsx", WINDOW);

	await register(application, { ...GITHUB, shortcut: "mod+shift+g" });
	await application.keyboard.press("mod+k");
	await goToEnd(application);
	expect(rows(application).slice(-4)).toEqual(["Widen the sidebar", "Narrow the sidebar", "# GitHub", GITHUB.label]);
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
	await goToEnd(application);
	expect(rows(application)).not.toContain(GITHUB.label);
	expect(rows(application)).toContain("Close the pull request");
});

test("shows a command that cannot run now, and runs it neither by its row nor by its keys", async () => {
	const application = await open("./window.tsx", WINDOW);

	await register(application, { ...GITHUB, shortcut: "mod+e", unavailable: true });
	await application.keyboard.press("mod+e");
	await application.keyboard.press("mod+k");
	await type(application, "pull");

	// Without a window, a row that comes in sight with the search has no role yet.
	expect(application.enabled(`text:${GITHUB.label}`)).toBe(false);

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
	await goToEnd(application);
	expect(rows(application)).not.toContain("Another");
});

test("finds one session among 500, and says how many it does not show", async () => {
	const application = await open("./many-sessions.tsx", WINDOW);

	// On a busy machine a step ends before this many sessions are drawn, and a key before the window is there goes nowhere.
	await application.waitFor("label:Search sessions");
	await application.keyboard.press("mod+k");
	await application.waitFor("text:Sessions, 5 of 500");
	expect(rows(application).slice(0, 4)).toEqual([
		"# Sessions, 5 of 500",
		"Draw a sessão de emparelhamento, session 200, Documentation, Waiting, 23h",
		"Fix the shell, session 2, Host, Active, 7m",
		"Measure how long the window takes to open with every session of a year, and say what limits it, A project whose name is longer than its place, Active, 14m",
	]);

	// The list draws only the rows near what shows, so the last command is not there yet.
	expect(rows(application).slice(-12)).toEqual([
		"New session",
		"Add a project",
		"Settle the session when the agent is done",
		"Stop the agent",
		"Delete the session…",
		"Hide the sidebar",
		"Search sessions",
		"Open the settings",
		"Open the projects",
		"Open the plugins",
		"Back",
		"Forward",
	]);

	await type(application, "review");
	await application.waitFor("text:Sessions, 50 of 100");

	await type(application, " 496");
	await application.waitUntil(() => rows(application).length === 2);
	await application.keyboard.press("enter");
	await application.waitFor("text:This is Review a sessão de emparelhamento, session 496.");
}, 60_000);
