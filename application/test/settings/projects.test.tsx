import type { App, OpenOptions } from "nsh/test";

import { findGlyph } from "@jade/icons/names";
import { describe, expect, open, test } from "nsh/test";

import { projectColors } from "../../src/themes/project-colors";

const DESKTOP: OpenOptions = { platform: "macos", width: 1200, height: 780 };

const PAGE = "id:settings >> role:tabpanel";
const NAME = "label:Name";
const REMOVE = "role:button[Remove…]";

/** Opens the page of the projects, or that of the one in a folder. */
async function openProjects(folder?: string, options: OpenOptions = {}): Promise<App> {
	const application = await open("./projects-window.tsx", { ...DESKTOP, ...options });

	await application.openWithUrl("jade://settings/projects");

	if (folder !== undefined) await application.press(`${PAGE} >> ${folderText(folder)}`);

	return application;
}

/** What finds a folder. A selector that begins with a slash is an expression. */
const folderText = (folder: string) => `text:/^${folder.replaceAll("/", String.raw`\/`)}$/`;

const isOpen = (application: App, page: string) => application.count(`role:tabpanel[${page}]`) === 1;

const lists = (application: App, text: string) =>
	application.count(`${PAGE} >> ${text.startsWith("/") ? folderText(text) : `text:${text}`}`) > 0;

/** Whether the main window has a session in its list. */
const hasSession = (application: App, title: string) => application.count(`text:${title}`) > 0;

describe("the page of the projects", () => {
	test("lists each one with its folder, and says which one is gone from its place", async () => {
		const application = await openProjects();

		for (const text of [
			"/Users/person/Developer/Jade",
			"/Volumes/Backup/Jade",
			"/Users/person/Documents/Notes",
			"The folder is not in its place, so no session can start here. Put it back, or remove the project.",
		])
			expect([text, lists(application, text)]).toEqual([text, true]);
	});

	test("opens from the command center, and with Return on a row, and goes back to it", async () => {
		const application = await open("./projects-window.tsx", DESKTOP);

		await application.keyboard.press("mod+k");
		await application.type("Search sessions and commands", "open projects");
		await application.keyboard.press("enter");
		expect(isOpen(application, "Projects")).toBe(true);

		await application.keyboard.press("tab");
		await application.keyboard.press("enter");
		expect(isOpen(application, "Jade")).toBe(true);
		expect(application.texts("id:settings >> id:panelHeader").join("")).toBe("Settings/Projects/Jade");

		await application.press("label:Back to Projects");
		expect(isOpen(application, "Projects")).toBe(true);
	});

	test("adds a project and opens its page, also when it was there before", async () => {
		const application = await openProjects();

		await application.press("role:button[Choose a folder…]");
		expect(isOpen(application, "Website")).toBe(true);

		await application.press("label:Back to Projects");
		await application.press("role:button[Choose a folder…]");
		expect(isOpen(application, "Jade")).toBe(true);

		await application.press("label:Back to Projects");
		expect(application.count(`${PAGE} >> ${folderText("/Users/person/Developer/Jade")}`)).toBe(1);
	});

	test("says why it did not add one", async () => {
		const application = await openProjects();

		await application.host.send("fail", { reason: "hostAway" });
		await application.press("role:button[Choose a folder…]");
		expect(
			lists(application, "Jade could not add the project. The host is away. Try again once Jade is connected to it."),
		).toBe(true);
	});

	test("is found by the name and by the folder of a project", async () => {
		const application = await openProjects();

		await application.type("label:Search settings", "backup");
		expect([application.count("role:tab[Projects]"), application.count("role:tab[Jade]")]).toEqual([1, 1]);
	});
});

describe("the name of a project", () => {
	test("changes everywhere with Return, without the space around it", async () => {
		const application = await openProjects("/Users/person/Developer/Jade");

		await application.clear(NAME);
		await application.type(NAME, "  Green stone ");
		await application.keyboard.press("enter");

		expect([application.value(NAME), isOpen(application, "Green stone")]).toEqual(["Green stone", true]);
		expect(hasSession(application, "/^Green stone$/")).toBe(true);

		// The other one has the same name, and keeps it.
		await application.press("label:Back to Projects");
		expect(application.texts(PAGE).join("")).toContain("JJade/Volumes/Backup/Jade");
	});

	test("goes back to the one of the host with Escape, and cannot be empty", async () => {
		const application = await openProjects("/Users/person/Developer/Empty");

		await application.clear(NAME);
		await application.keyboard.press("enter");
		expect(lists(application, "The project needs a name with at least one letter.")).toBe(true);

		await application.keyboard.press("escape");
		expect([application.value(NAME), lists(application, "The project needs a name with at least one letter.")]).toEqual(
			["Empty", false],
		);
	});

	test("stays with its problem when the host does not take it, also in the list", async () => {
		const application = await openProjects("/Users/person/Developer/Empty");

		await application.host.send("fail", { reason: "hostAway" });
		await application.clear(NAME);
		await application.type(NAME, "Full");
		await application.press("label:Back to Projects");
		expect(lists(application, "The new name was not saved. Open the project to see why.")).toBe(true);

		await application.host.send("fail");
		await application.press(`${PAGE} >> ${folderText("/Users/person/Developer/Empty")}`);
		expect(application.value(NAME)).toBe("Full");

		await application.press(NAME);
		await application.keyboard.press("enter");
		expect(isOpen(application, "Full")).toBe(true);
	});
});

/** What draws the mark of the open session in the header of the main window. */
const headerMark = (application: App) => application.texts("id:panelHeader >> nth=0").join("").charAt(0);

const ICON = "id:iconPicker";
const SEARCH = "label:Search icons";

/** Opens the grid of the icons of a project. */
async function openIcons(folder: string, options?: OpenOptions): Promise<App> {
	const application = await openProjects(folder, options);

	await application.press(ICON);
	await application.waitFor("role:option[Activity]");

	return application;
}

/** The icon that Return chooses, as the line under the grid names it. */
const marked = (application: App) => application.texts("id:iconName").join("");

describe("the icon of a project", () => {
	test("changes everywhere after a search and Return, and goes back to the letter", async () => {
		const application = await openIcons("/Users/person/Developer/Jade");
		expect(headerMark(application)).toBe(findGlyph("gem"));
		expect(marked(application)).toBe("Gem");

		await application.type(SEARCH, "rocket");
		await application.keyboard.press("enter");
		expect([application.count(SEARCH), application.count("label:Icon: Rocket")]).toEqual([0, 1]);
		expect(headerMark(application)).toBe(findGlyph("rocket"));

		await application.press(ICON);
		await application.press("role:option[The letter J]");
		expect([headerMark(application), application.count("label:Icon: The letter J")]).toEqual(["J", 1]);
	});

	test("is reached with the arrows, also after a search, and Escape changes nothing", async () => {
		const application = await openIcons("/Volumes/Backup/Jade");
		expect(marked(application)).toBe("The letter J");

		// Nothing is over the first row or before the first cell.
		for (const key of ["up", "left"]) await application.keyboard.press(key);
		expect(marked(application)).toBe("The letter J");

		await application.keyboard.press("right");
		const beside = marked(application);
		await application.keyboard.press("down");
		await application.keyboard.press("up");
		expect(marked(application)).toBe(beside);

		await application.type(SEARCH, "home");
		expect(marked(application)).toBe("House");
		await application.keyboard.press("right");
		expect(marked(application)).not.toBe("House");

		// The first Escape empties the search, and the second one closes the grid.
		await application.keyboard.press("escape");
		expect([application.value(SEARCH), marked(application)]).toEqual(["", "The letter J"]);
		await application.keyboard.press("escape");
		expect([application.count(SEARCH), application.count("label:Icon: The letter J")]).toEqual([0, 1]);
	});

	test("has a name for screen readers, and says which one is chosen", async () => {
		const application = await openIcons("/Users/person/Developer/Jade");
		const isSelected = (name: string) => application.accessibility(`role:option[${name}]`)?.selected === true;

		expect([isSelected("Gem"), isSelected("Activity")]).toEqual([true, false]);
		expect(application.count("role:listbox[Icon]")).toBe(1);

		await application.type(SEARCH, "no such thing");
		expect(application.shows("text:No icon matches “no such thing”.")).toBe(true);
	});

	test("shows in the list, the header, the command center, the composer and its list of projects", async () => {
		const application = await open("./projects-window.tsx", DESKTOP);
		const gem = findGlyph("gem") ?? "";
		const count = () => application.texts().filter((text) => text === gem).length;

		// Three rows of the list, and the header.
		expect(count()).toBe(4);

		await application.keyboard.press("mod+k");
		await application.waitFor("role:option[/^Draw the window/]");
		expect(count()).toBeGreaterThan(5);
		await application.keyboard.press("escape");

		await application.keyboard.press("mod+n");
		expect(application.texts("id:projectPicker").join("")).toContain(gem);

		const before = count();
		await application.press("id:projectPicker");
		expect(count()).toBe(before + 1);
	});

	test("gives way to the letter when this version does not have it, and says so", async () => {
		const application = await openProjects("/Users/person/Developer/Empty");

		expect(application.count("label:Icon: The letter E")).toBe(1);
		expect(
			lists(
				application,
				"This version of Jade does not have the icon “Github”, so the letter shows. You can choose another one.",
			),
		).toBe(true);
	});

	test("stays as it was when the host does not take another one, and says why", async () => {
		const application = await openIcons("/Users/person/Developer/Jade");

		await application.host.send("fail", { reason: "hostAway" });
		await application.press("role:option[Activity]");
		expect(application.count("label:Icon: Gem")).toBe(1);
		expect(
			lists(
				application,
				"Jade could not change the setting. The host is away. Try again once Jade is connected to it.",
			),
		).toBe(true);
	});
});

describe("the color of a project", () => {
	const color = (application: App) => application.spanStyle(`${ICON} >> text:${findGlyph("gem")}`).color;
	const isChecked = (application: App, name: string) => application.accessibility(`role:radio[${name}]`)?.checked;

	for (const colorScheme of ["light", "dark"] as const)
		test(`changes with a press, and goes back to the automatic one, in ${colorScheme}`, async () => {
			const colors = projectColors[colorScheme];
			const application = await openProjects("/Users/person/Developer/Jade", { colorScheme });
			expect([color(application), isChecked(application, "Green")]).toEqual([`${colors["project-green"]}ff`, "true"]);

			await application.press("role:radio[Violet]");
			expect(color(application)).toBe(`${colors["project-violet"]}ff`);

			await application.press("role:radio[Automatic]");
			expect(Object.values(colors).map((each) => `${each}ff`)).not.toContain(color(application));
		});

	test("is reached by keyboard alone, from the list to the icon and the color", async () => {
		const application = await open("./projects-window.tsx", DESKTOP);

		// The settings open with the keyboard on the first page, and a project with the keyboard on the link that leads up.
		await application.keyboard.press("mod+,");
		for (const key of ["down", "down", "down", "tab", "enter", "tab", "enter"]) await application.keyboard.press(key);
		await application.waitFor(SEARCH);

		await application.keyboard.press("right");
		await application.keyboard.press("enter");
		expect(application.count("label:Icon: Gem")).toBe(0);

		for (const key of ["tab", "right"]) await application.keyboard.press(key);
		expect(isChecked(application, "Teal")).toBe("true");
	});

	test("is the automatic one when this version does not know it", async () => {
		const application = await openProjects("/Users/person/Developer/Empty");

		expect(isChecked(application, "Automatic")).toBe("true");
	});

	test("does not change with the name", async () => {
		const application = await openProjects("/Volumes/Backup/Jade");
		const fill = () => application.viewStyle(`${ICON} >> id:projectMark`)?.backgroundColor;
		const before = fill();

		await application.clear(NAME);
		await application.type(NAME, "Another");
		await application.keyboard.press("enter");
		expect([application.count("label:Icon: The letter A"), fill()]).toEqual([1, before]);
	});
});

describe("removing a project", () => {
	test("says first what goes and what stays, and does nothing without an answer", async () => {
		const application = await openProjects("/Users/person/Developer/Jade");

		await application.press(REMOVE);
		expect(application.dialogs().at(0)).toMatchObject({
			title: "Remove “Jade” from Jade?",
			message:
				"Its 4 sessions leave Jade, and adding the project again does not bring them back. The agents of 2 sessions have not finished, and they stop now. The folder and the histories that the agents keep stay where they are.",
		});

		expect([isOpen(application, "Jade"), hasSession(application, "Draw the window")]).toEqual([true, true]);
	});

	test("takes its sessions away, keeps the others and goes back to the list", async () => {
		const application = await openProjects("/Users/person/Developer/Jade");
		application.onDialog(() => "Remove");

		await application.press(REMOVE);
		expect(isOpen(application, "Projects")).toBe(true);
		expect(lists(application, "/Users/person/Developer/Jade")).toBe(false);
		expect(
			["Draw the window", "Write a note", "Work without a project"].map((title) => hasSession(application, title)),
		).toEqual([false, true, true]);
	});

	test("tells of a text that was not sent, and of a project without sessions", async () => {
		const application = await open("./projects-window.tsx", DESKTOP);

		await application.press("text:Write a note");
		await application.type("label:Prompt", "One thing more");
		await application.openWithUrl("jade://settings/projects");
		await application.press(`${PAGE} >> ${folderText("/Users/person/Documents/Notes")}`);
		await application.press(REMOVE);

		await application.press("label:Back to Projects");
		await application.press(`${PAGE} >> ${folderText("/Users/person/Developer/Empty")}`);
		await application.press(REMOVE);

		expect(application.dialogs().map(({ message }) => message)).toEqual([
			"Its session leaves Jade, and adding the project again does not bring it back. What you wrote there and did not send goes too. The folder and the histories that the agents keep stay where they are.",
			"It has no sessions. The folder stays where it is.",
		]);
	});

	test("says why the host did not do it, and keeps the page", async () => {
		const application = await openProjects("/Users/person/Developer/Jade");
		application.onDialog(() => "Remove");

		await application.host.send("fail", { reason: "hostAway" });
		await application.press(REMOVE);
		expect(isOpen(application, "Jade")).toBe(true);
		expect(
			lists(
				application,
				"Jade could not remove the project. The host is away. Try again once Jade is connected to it.",
			),
		).toBe(true);
	});

	test("by another client shows the list in the place of its page", async () => {
		const application = await openProjects("/Users/person/Developer/Jade");

		await application.host.send("remove", "jade");
		await application.waitFor("role:tabpanel[Projects]");
		expect(lists(application, "/Users/person/Developer/Jade")).toBe(false);
	});
});

for (const platform of ["ios", "android"] as const)
	test(`opens a project and removes it on ${platform}`, async () => {
		const application = await openProjects(undefined, { platform, width: 390, height: 844 });
		application.onDialog(() => "Remove");

		await application.press(folderText("/Users/person/Developer/Empty"));
		expect(application.value(NAME)).toBe("Empty");

		await application.press(REMOVE);
		await application.waitFor(folderText("/Users/person/Developer/Empty"), { state: "gone" });
		expect(application.shows(folderText("/Users/person/Developer/Jade"))).toBe(true);
	});

for (const platform of ["ios", "android"] as const)
	test(`chooses an icon and a color on ${platform}`, async () => {
		const application = await openProjects(undefined, { platform, width: 390, height: 844 });

		await application.press(folderText("/Users/person/Developer/Empty"));
		await application.press(ICON);
		await application.press("role:option[Activity]");
		await application.waitFor(SEARCH, { state: "gone" });
		expect(application.count("label:Icon: Activity")).toBe(1);

		await application.press("role:radio[Teal]");
		expect(application.accessibility("role:radio[Teal]")?.checked).toBe("true");
	});
