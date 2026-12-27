import type { App, OpenOptions } from "nsh/test";

import { describe, expect, open, test } from "nsh/test";

const WINDOW: OpenOptions = { platform: "macos", width: 1200, height: 780 };

const OWN = "Escrever o plugin de git";
const SEVERAL = "Mostrar as mudanças de cada sessão";
const ODD = "Redesenhar o núcleo do host";
const NOTHING = "Explicar os plugins no site";
const WITHOUT = "Resumir um artigo";

const PANEL = "id:changesPanel";

/** What the panel brings comes in the next turns of the engine. */
const SOON = 100;

/** The application with that session open and what it changed beside it. */
async function openChanges(title: string, options?: OpenOptions): Promise<App> {
	const application = await open("./window.tsx", { ...WINDOW, ...options });

	await application.press(`text:${title} >> nth=0`);
	await application.keyboard.press("mod+alt+b");
	await application.wait(SOON);

	return application;
}

const files = (application: App) => application.count(`${PANEL} >> id:changedFile`);
const shows = (application: App, words: string) => application.shows(`${PANEL} >> text:${words}`);

const openFile = async (application: App, name: string) => {
	await application.press(`${PANEL} >> text:${name}`);
	await application.wait(SOON);
};

/** A folder with one file, which the session shares with nobody. */
const folder = (path: string, linesAdded = 1) => ({
	folder: "/work/Plugins",
	name: "Plugins",
	branch: "T-1",
	isWorktree: true,
	comparedWith: "main",
	edited: { files: [{ path, change: "modified", linesAdded, linesRemoved: 0 }], count: 1, linesAdded, linesRemoved: 0 },
});

const patch = (line: string) => ({ type: "patch", patch: `--- a/one.ts\n+++ b/one.ts\n@@ -1 +1 @@\n-old\n+${line}\n` });

describe("the changes of a session", () => {
	test("has the files of its worktree, with their numbers and those of all", async () => {
		const application = await openChanges(OWN);

		expect(files(application)).toBe(43);
		expect(shows(application, "Since main")).toBe(true);
		expect(shows(application, "43 files")).toBe(true);
		expect(shows(application, "T-0243-git-plugin")).toBe(true);
		expect(application.shows(`${PANEL} >> role:button[packages/plugin-sdk/host.json, /^Lines added: 1/]`)).toBe(false);
		expect(application.shows(`${PANEL} >> id:otherChanges`)).toBe(false);
	});

	test("has each repository with a change, and folds what others changed in a shared folder", async () => {
		const application = await openChanges(SEVERAL);

		expect(application.count("id:changedRepository")).toBe(3);
		expect(shows(application, "main, in the project folder")).toBe(true);
		expect(shows(application, "T-0241.md")).toBe(false);

		await application.press("id:otherChanges");
		expect(shows(application, "T-0241.md")).toBe(true);
		await application.press("id:otherChanges");
		expect(shows(application, "T-0241.md")).toBe(false);
	});

	test("compares with something else", async () => {
		const application = await openChanges(OWN);

		await application.press("id:comparison");
		await application.press("role:menuitemradio[/^Not committed/]");
		await application.wait(SOON);
		expect(files(application)).toBe(0);
		expect(shows(application, "Everything is in a commit.")).toBe(true);
	});

	test("opens a file in its place, and closes it", async () => {
		const application = await openChanges(OWN);

		await openFile(application, "host-interfaces.ts");
		expect(application.count("id:patch")).toBe(1);
		expect(files(application)).toBe(43);

		await openFile(application, "host-interfaces.ts");
		expect(application.count("id:patch")).toBe(0);
	});

	test("says why a file has no lines", async () => {
		const application = await openChanges(ODD);

		for (const [name, words] of [
			["LICENSE.md", "The content is the same. Only the name or the mode of the file changed."],
			["icon.png", "The file is no text, so there are no lines to show."],
			["large.json", "The change is longer than 4 MB and does not show here. Open the file in your editor."],
			["gone.rs", "The file has no change any more."],
		]) {
			await openFile(application, name);
			expect(shows(application, words)).toBe(true);
			await openFile(application, name);
		}
	});

	test("tells that a file did not come, and reads it again", async () => {
		const application = await openChanges(OWN);

		await application.host.send("away", true);
		await openFile(application, "host-interfaces.ts");
		expect(shows(application, "/^The change did not come. The host is away/")).toBe(true);

		await application.host.send("away", false);
		await application.press(`${PANEL} >> text:Try again`);
		await application.wait(SOON);
		expect(application.count("id:patch")).toBe(1);
		expect(shows(application, "/^The change did not come/")).toBe(false);
	});

	test("reads an open file again with a new list, when the person asks and when the turn ends", async () => {
		const application = await openChanges(ODD);
		const change = async (line: string) => application.host.send("file", { path: "one.ts", content: patch(line) });

		const tell = async (added: number) => {
			await application.host.send("changes", {
				session: "works",
				told: { mainBranch: { repositories: [folder("one.ts", added)] } },
			});

			await application.wait(SOON);
		};

		await change("first");
		await tell(1);
		await openFile(application, "one.ts");
		expect(shows(application, "/first/")).toBe(true);

		await change("second");
		await tell(2);
		expect(shows(application, "/second/")).toBe(true);

		// The numbers are the same, so no list comes.
		await change("third");
		await application.press("id:lookAgain");
		await application.wait(SOON);
		expect(shows(application, "/third/")).toBe(true);

		await change("fourth");
		await application.host.send("endTurn");
		await application.wait(SOON);
		expect(shows(application, "/fourth/")).toBe(true);
	});

	test("keeps the list of before when the plugin fails, and says so", async () => {
		const application = await openChanges(OWN);

		await application.host.send("changes", { session: "own", told: { mainBranch: { problem: "git ended with 128" } } });
		await application.wait(SOON);
		expect(files(application)).toBe(43);
		expect(shows(application, "The list may be out of date. The plugin said: git ended with 128")).toBe(true);
	});

	test("says what there is instead of a list", async () => {
		const application = await openChanges(NOTHING);

		expect(shows(application, "Nothing changed")).toBe(true);
		await application.press(`text:${WITHOUT} >> nth=0`);
		await application.press("label:Show the panel");
		await application.wait(SOON);
		expect(shows(application, "No git repository")).toBe(true);
	});

	test("waits for the plugin without a word about changes", async () => {
		const application = await open("./window.tsx", WINDOW);

		await application.host.send("held", true);
		await application.press(`text:${OWN} >> nth=0`);
		await application.keyboard.press("mod+alt+b");
		expect(shows(application, "Looking for changes…")).toBe(true);
		expect(shows(application, "Nothing changed")).toBe(false);

		await application.host.send("held", false);
		await application.wait(SOON);
		expect(files(application)).toBe(43);
	});

	test("goes with its plugin, and comes back with it", async () => {
		const application = await openChanges(OWN);

		await application.host.send("plugin", false);
		await application.wait(SOON);
		expect(application.shows(PANEL)).toBe(false);
		expect(application.shows("This view is gone for now")).toBe(true);

		await application.host.send("plugin", true);
		await application.wait(SOON);
		expect(files(application)).toBe(43);
	});

	test("shows 200 files of a long list at once, and says how many it does not have", async () => {
		const application = await openChanges(ODD);
		const many = Array.from({ length: 250 }, (_, index) => ({
			path: `src/${index}.ts`,
			change: "modified",
			linesAdded: 1,
			linesRemoved: 0,
		}));

		const repository = { ...folder("one.ts"), edited: { files: many, count: 1300, linesAdded: 1300, linesRemoved: 0 } };

		await application.host.send("changes", { session: "works", told: { mainBranch: { repositories: [repository] } } });
		await application.wait(SOON);
		expect(files(application)).toBe(200);

		await application.press("id:moreFiles");
		expect(files(application)).toBe(250);
		expect(shows(application, "And 1,050 more files, which do not fit in the list")).toBe(true);
	});

	test("goes through the files with the arrows, which open and close them", async () => {
		const application = await openChanges(OWN);

		// From the composer through its buttons, the tab and the bar of the panel, to the first file.
		for (let count = 0; count < 7; count += 1) await application.keyboard.press("tab");

		for (let count = 0; count < 2; count += 1) await application.keyboard.press("down");
		await application.keyboard.press("right");
		await application.wait(SOON);
		expect(application.count("id:patch")).toBe(1);
		await application.keyboard.press("left");
		expect(application.count("id:patch")).toBe(0);
	});
});

describe("what a session changed, in the list and in its header", () => {
	const row = (title: string, words: string) => application_row(title, words);

	test("stands in the row in the place of the host", async () => {
		const application = await open("./window.tsx", WINDOW);

		expect(application.shows(`role:button[${row(OWN, "T-0243-git-plugin")}]`)).toBe(true);
		expect(application.shows(`role:button[${row(SEVERAL, "2 worktrees")}]`)).toBe(true);
		expect(application.shows("text:+2,075")).toBe(true);
	});

	test("goes from the row with its plugin, and leaves the host", async () => {
		const application = await open("./window.tsx", WINDOW);

		await application.host.send("marks", { session: "own" });
		expect(application.shows("text:+2,075")).toBe(false);
		expect(application.shows("text:T-0243-git-plugin")).toBe(false);
	});

	test("opens from the header", async () => {
		const application = await open("./window.tsx", WINDOW);

		await application.press(`text:${OWN} >> nth=0`);
		await application.press("label:Show the changes in T-0243-git-plugin");
		await application.wait(SOON);
		expect(files(application)).toBe(43);

		// A session without marks has nothing to name.
		await application.press(`text:${WITHOUT} >> nth=0`);
		expect(application.shows("id:branchMark")).toBe(false);
	});
});

describe("on a phone", () => {
	const PHONE = { platform: "android", width: 393, height: 852, safeArea: { top: 59, bottom: 34 } } as const;

	test("opens a file on a page of its own, and goes back to the list", async () => {
		const application = await open("./window.tsx", PHONE);

		await application.press(`text:${OWN} >> nth=0`);
		await application.press("Show the views");
		expect(application.shows("T-0243-git-plugin")).toBe(true);

		await application.press("text:Changes");
		await application.wait(1000);
		expect(files(application)).toBe(43);
		expect(application.shows("id:changesTotal")).toBe(true);

		await application.press(`${PANEL} >> text:host-interfaces.ts`);
		await application.wait(1000);
		expect(application.count("id:patch")).toBe(1);

		await application.back();
		await application.wait(1000);
		expect(application.count("id:patch")).toBe(0);
		expect(files(application)).toBe(43);
	});
});

/** The label of a row begins with the title, its state and where the session works. */
function application_row(title: string, words: string): string {
	return `/^${title}, .*${words}/`;
}
