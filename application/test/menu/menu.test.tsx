import type { MenuItem } from "nsh/desktop";
import type { App, OpenOptions } from "nsh/test";

import { expect, open, test } from "nsh/test";

type Entry = Extract<MenuItem, { label?: string }>;

function openMenu(options: OpenOptions = {}): Promise<App> {
	return open("./window.tsx", { platform: "macos", width: 1200, height: 780, clock: {}, ...options });
}

/** The menus of the bar, as the system got them last. */
function menus(application: App): Entry[] {
	return JSON.parse(application.storage().menu) as Entry[];
}

/** A line for each entry of a menu, with its keys, and in brackets when it is dimmed. */
function lines(application: App, menu: string): string[] {
	const items = (menus(application).find(({ label }) => label === menu)?.submenu ?? []) as (MenuItem | false)[];

	return items.flatMap((item) => {
		if (!item) return [];

		if ("type" in item) return "-";

		const { label, role, shortcut, disabled } = item;
		const line = [label ?? `role ${role}`, shortcut].filter(Boolean).join(" ");

		return disabled ? `(${line})` : line;
	});
}

const choose = (application: App, ...path: string[]) => application.host.send("choose", path);

const isVisible = (application: App) => application.window("main").state()?.visible === true;

test("has the menus of a Mac, with what cannot be done now dimmed", async () => {
	const application = await openMenu();

	expect(menus(application).map(({ label }) => label)).toEqual([
		"Jade",
		"File",
		"Edit",
		"View",
		"Session",
		"Window",
		"Help",
	]);

	expect(lines(application, "Jade")).toEqual([
		"role about",
		"-",
		"Settings… mod+,",
		"-",
		"role hide",
		"role hideOthers",
		"role showAll",
		"-",
		"role quit",
	]);

	expect(lines(application, "File")).toEqual([
		"New Session mod+n",
		"Add Project…",
		"-",
		"(Close Tab)",
		"Close Window mod+w",
	]);

	expect(lines(application, "Edit").slice(-2)).toEqual(["-", "Search Sessions mod+alt+f"]);

	expect(lines(application, "View")).toEqual([
		"Hide Sidebar mod+b",
		"(Show Panel mod+alt+b)",
		"-",
		"Command Center mod+k",
		"-",
		"(Back mod+[)",
		"(Forward mod+])",
		"-",
		"role toggleFullScreen",
	]);

	// The open session waits for an answer.
	expect(lines(application, "Session")).toEqual([
		"Settle Session When Agent Is Done",
		"Stop Agent",
		"-",
		"(Continue Queue)",
		"(Send Next Queued Message Now)",
		"(Change Last Queued Message)",
		"-",
		"Delete Session…",
	]);

	expect(lines(application, "Window")).toEqual(["role minimize", "role zoom", "-"]);
	expect(lines(application, "Help")).toEqual(["Jade on GitHub"]);
});

test("speaks the language of the person, also when that changes", async () => {
	const application = await openMenu({ locale: "pt-BR" });

	expect(menus(application).map(({ label }) => label)).toEqual([
		"Jade",
		"Arquivo",
		"Editar",
		"Visualizar",
		"Sessão",
		"Janela",
		"Ajuda",
	]);

	expect(lines(application, "Arquivo")[0]).toBe("Nova Sessão mod+n");

	await application.setLocaleSettings({ languages: ["en-US"] });
	expect(lines(application, "File")[0]).toBe("New Session mod+n");
});

test("follows what the person does, and does it", async () => {
	const application = await openMenu();

	await choose(application, "View", "Hide Sidebar");
	expect(lines(application, "View")[0]).toBe("Show Sidebar mod+b");

	// The search is in the sidebar, which comes back for it.
	await choose(application, "Edit", "Search Sessions");
	await application.keyboard.press("a");
	expect([lines(application, "View")[0], application.value("Search sessions")]).toEqual(["Hide Sidebar mod+b", "a"]);

	await application.press("Update the threat model");
	expect(lines(application, "Session").slice(0, 2)).toEqual(["Settle Session", "(Stop Agent)"]);

	await choose(application, "Session", "Settle Session");
	expect(lines(application, "Session")[0]).toBe("Bring Session Back");

	await choose(application, "View", "Back");
	expect(application.shows("The window has two parts:")).toBe(true);
	expect(lines(application, "View").slice(5, 7)).toEqual(["(Back mod+[)", "Forward mod+]"]);
});

test("stops the agent of the open session", async () => {
	const application = await openMenu();

	await application.press("Run plugins in JavaScript");
	await choose(application, "Session", "Stop Agent");
	expect(lines(application, "Session").slice(0, 2)).toEqual(["Settle Session", "(Stop Agent)"]);
});

test("closes the command center before it runs what the person chose", async () => {
	const application = await openMenu();

	await choose(application, "View", "Command Center");
	expect(application.count("label:Command center")).toBe(1);

	await choose(application, "File", "New Session");
	expect([application.count("label:Command center"), application.value("Prompt")]).toEqual([0, ""]);
});

test("adds a project and begins a session in it, and gives an empty one that is open that project", async () => {
	const application = await openMenu();

	await choose(application, "File", "Add Project…");
	expect(application.count("label:Project: Notes")).toBe(1);

	await choose(application, "File", "Add Project…");
	expect([application.count("label:Project: Website"), application.count("label:Project: Notes")]).toEqual([1, 0]);

	// The person picked no folder.
	await choose(application, "File", "Add Project…");
	expect(application.count("label:Project: Website")).toBe(1);
});

test("gives Command+W to the tab while there is one, and then to the window", async () => {
	const application = await openMenu({ storage: { hasView: "true" } });

	await application.keyboard.press("mod+alt+b");
	expect(lines(application, "File").slice(-2)).toEqual(["Close Tab mod+w", "Close Window mod+shift+w"]);

	await choose(application, "File", "Close Tab");
	expect([lines(application, "File").slice(-2), isVisible(application)]).toEqual([
		["(Close Tab)", "Close Window mod+w"],
		true,
	]);
});

test("brings the closed window back for what needs it, and dims the rest", async () => {
	const application = await openMenu();

	await choose(application, "File", "Close Window");
	expect(isVisible(application)).toBe(false);
	expect(lines(application, "Window").at(-1)).toBe("Main Window");
	expect(lines(application, "File")).toEqual([
		"New Session mod+n",
		"Add Project…",
		"-",
		"(Close Tab)",
		"(Close Window mod+w)",
	]);

	expect(lines(application, "View").slice(0, 7)).toEqual([
		"(Hide Sidebar mod+b)",
		"(Show Panel mod+alt+b)",
		"-",
		"Command Center mod+k",
		"-",
		"(Back mod+[)",
		"(Forward mod+])",
	]);

	for (const path of [
		["Window", "Main Window"],
		["File", "New Session"],
		["Jade", "Settings…"],
	]) {
		await choose(application, ...path);
		expect(isVisible(application)).toBe(true);
		await application.window("main").pressClose();
	}
});

test("is about the settings while they are in front", async () => {
	const application = await openMenu();

	await application.press("Update the threat model");
	await choose(application, "Jade", "Settings…");

	expect(lines(application, "File")).toEqual([
		"(New Session mod+n)",
		"(Add Project…)",
		"-",
		"(Close Tab)",
		"Close Window mod+w",
	]);

	expect(lines(application, "Edit").at(-1)).toBe("Search Settings mod+alt+f");
	expect(lines(application, "Session")[0]).toBe("(Settle Session)");
	expect(lines(application, "View").slice(5, 7)).toEqual(["(Back mod+[)", "(Forward mod+])"]);

	await application.press("role:tab[Notifications]");
	await choose(application, "View", "Back");
	expect(application.count("role:tabpanel[General]")).toBe(1);

	// The session behind them did not change.
	expect(application.count("text:Update the threat model")).toBe(2);

	await application.keyboard.press("mod+alt+f");
	await application.keyboard.press("a");
	expect(application.value("Search settings")).toBe("a");

	await application.keyboard.press("mod+w");
	expect([application.windowIds(), isVisible(application)]).toEqual([["main"], true]);
});
