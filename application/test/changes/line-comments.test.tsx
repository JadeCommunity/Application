import type { App, OpenOptions } from "nsh/test";

import { describe, expect, open, test } from "nsh/test";

const WINDOW: OpenOptions = { platform: "macos", width: 1200, height: 780 };
const PHONE: OpenOptions = { platform: "android", width: 393, height: 852, safeArea: { top: 59, bottom: 34 } };

const OWN = "Escrever o plugin de git";
const WORKS = "Redesenhar o núcleo do host";

const FOLDER = "/Users/person/Developer/Jade/Plugins";
const FIELD = "id:commentField";
const COMPOSER = "id:composer";

/** What the panel brings comes in the next turns of the engine. */
const SOON = 100;

const BEFORE = ["const first = one();", "const second = 2;", "const last = nine();"];
const NOW = ["const first = one();", "const second = two();", "const third = three();", "const last = nine();"];

/** A change of `one.ts` that has these lines now, after so many others. */
function patchOf(second: string, above = 0) {
	const moved = Array.from({ length: above }, (_, index) => `+const above = ${index};\n`).join("");
	const lines = ` ${BEFORE[0]}\n${moved}-${BEFORE[1]}\n+${second}\n+${NOW[2]}\n ${BEFORE[2]}\n`;

	return { type: "patch", patch: `--- a/one.ts\n+++ b/one.ts\n@@ -1,3 +1,${4 + above} @@\n${lines}` };
}

const listOf = (...paths: string[]) => ({
	folder: FOLDER,
	name: "Plugins",
	branch: "T-1",
	isWorktree: true,
	comparedWith: "main",
	edited: {
		files: paths.map((path) => ({ path, change: "modified", linesAdded: 2, linesRemoved: 1 })),
		count: paths.length,
		linesAdded: 2,
		linesRemoved: 1,
	},
});

async function tell(application: App, session: string, ...paths: string[]) {
	await application.host.send("changes", { session, told: { mainBranch: { repositories: [listOf(...paths)] } } });
	await application.wait(SOON);
}

/** The application with what the session `own` changed beside it. */
async function openPanel(options?: OpenOptions): Promise<App> {
	const application = await open("./window.tsx", { ...WINDOW, ...options });

	await application.host.send("file", { path: "one.ts", content: patchOf(NOW[1]) });
	await application.press(`text:${OWN} >> nth=0`);
	await tell(application, "own", "one.ts", "two.ts");
	await application.press("label:Show the panel");
	await application.wait(SOON);

	return application;
}

/** The same with `one.ts` open. */
async function openFile(options?: OpenOptions): Promise<App> {
	const application = await openPanel(options);

	await application.press("id:changesPanel >> text:one.ts");
	await application.wait(SOON);

	return application;
}

/** Presses the number of a line of now, which stands at the right of that of before. */
async function comment(application: App, number: "2" | "3", words: string) {
	await application.press(`id:patch >> text:${number} >> nth=${number === "2" ? 1 : 0}`);
	await application.wait(SOON);
	await application.type(FIELD, words);
	await application.keyboard.press("enter");
	await application.wait(SOON);
}

const cards = (application: App) => application.texts("id:lineComment").join(" ");
const shows = (application: App, words: string) => application.shows(`text:${words}`);

describe("a comment on a line", () => {
	test("stands under it, can be changed and goes away", async () => {
		const application = await openFile();

		await comment(application, "3", "Why three?");
		expect(application.count(FIELD)).toBe(0);
		expect(cards(application)).toContain("Line 3 · Goes with your next message");
		expect(shows(application, "1 comment goes with the message")).toBe(true);
		expect(application.count("role:button[/^one.ts, .*, 1 comment$/]")).toBe(1);

		await application.press("label:Change the comment");
		await application.type(FIELD, " And why here?");
		await application.press("text:Save");
		expect(cards(application)).toContain("Why three? And why here?");

		await application.press("id:lineComment >> label:Remove the comment");
		expect(application.count("id:lineComment")).toBe(0);
		expect(application.count("id:draftComments")).toBe(0);
	});

	test("goes with its session, which the question says also of one that is not finished", async () => {
		const application = await openFile();

		application.onDialog(() => "Cancel");
		await application.press("id:patch >> text:3 >> nth=0");
		await application.wait(SOON);
		await application.type(FIELD, "Why three?");
		await application.rightClick(`text:${OWN} >> nth=0`);
		await application.press("role:menuitem[Delete the session…]");
		expect(application.dialogs().at(0)?.message).toContain("What you wrote there and did not send goes too.");

		await application.host.send("removeElsewhere", "own");
		await application.wait(SOON);
		expect(shows(application, `“${OWN}” was deleted`)).toBe(true);
		expect([application.count("id:lineComment"), application.count("id:draftComments")]).toEqual([0, 0]);
	});

	test("takes several lines that the pointer went over", async () => {
		const application = await openFile();

		await application.drag("id:patch >> text:2 >> nth=1", "id:patch >> text:3 >> nth=0");

		// The release of the mouse opens the field, which only a real window tells.
		if (application.count(FIELD) === 0) await application.press("id:beginComment >> nth=0");

		await application.wait(SOON);
		expect(cards(application)).toContain("Lines 2 to 3");
	});

	test("begins with the keyboard, which stays on it and then on its file", async () => {
		const application = await openPanel();

		// To the row of the file, which the arrow opens, and from there into its change.
		for (let count = 0; count < 12 && application.count("id:patch") === 0; count += 1) {
			await application.keyboard.press("tab");
			await application.keyboard.press("right");
			await application.wait(SOON);
		}

		await application.keyboard.press("tab");
		expect(shows(application, "C to comment on a line")).toBe(true);

		await application.keyboard.press("c");
		await application.wait(SOON);
		expect(shows(application, "/^↑ ↓ choose the line/")).toBe(true);

		// Over the removed line to the first new one, and one more.
		await application.keyboard.press("down");
		await application.keyboard.press("down");
		await application.keyboard.press("shift+down");
		await application.keyboard.press("c");
		await application.wait(SOON);
		expect(cards(application)).toContain("Lines 2 to 3");

		await application.type(FIELD, "Both");
		await application.keyboard.press("enter");
		await application.wait(SOON);
		expect(cards(application)).toContain("Both");
		expect(application.count(FIELD)).toBe(0);

		// The keyboard is on the button that changes it, and the next one removes it.
		await application.keyboard.press("enter");
		expect(application.count(FIELD)).toBe(1);
		await application.keyboard.press("escape");
		await application.wait(SOON);
		await application.keyboard.press("tab");
		await application.keyboard.press("enter");
		await application.wait(SOON);
		expect(application.count("id:lineComment")).toBe(0);

		// The left arrow closes the file, whose row has the keyboard then.
		await application.keyboard.press("left");
		expect(application.count("id:patch")).toBe(0);
	});

	test("keeps on Escape what the person wrote, and takes it back with the button", async () => {
		const application = await openFile();

		await application.press("id:patch >> text:3 >> nth=0");
		await application.wait(SOON);
		await application.keyboard.press("escape");
		expect(application.count(FIELD)).toBe(0);

		await comment(application, "3", "First");
		await application.press("label:Change the comment");
		await application.type(FIELD, " and more");
		await application.keyboard.press("escape");
		expect(application.count(FIELD)).toBe(1);

		await application.press("text:Cancel");
		expect(application.count(FIELD)).toBe(0);
		expect(cards(application)).toContain("First");
		expect(cards(application)).not.toContain("and more");
	});

	test("stays with the draft of its session, also while it is written and after a restart", async () => {
		const application = await openFile();

		await application.press("id:patch >> text:3 >> nth=0");
		await application.wait(SOON);
		await application.type(FIELD, "Half a sen");

		await application.press(`text:${WORKS} >> nth=0`);
		expect(application.count("id:draftComments")).toBe(0);

		const next = await openFile({ storage: application.storage() });

		expect(shows(next, "1 comment goes with the message")).toBe(true);
		expect(cards(next)).toContain("Half a sen");
	});

	test("follows its line, and says when that changed", async () => {
		const application = await openFile();

		await comment(application, "2", "Why two?");
		await application.host.send("file", { path: "one.ts", content: patchOf(NOW[1], 3) });
		await tell(application, "own", "one.ts");
		expect(cards(application)).toContain("Line 5 · Goes with your next message");

		await application.host.send("file", { path: "one.ts", content: patchOf("const second = 7;", 3) });
		await tell(application, "own", "one.ts", "two.ts");
		expect(cards(application)).toContain("Line 5 · The lines changed after the comment");
		expect(cards(application)).toContain("+ const second = two();");

		// Without a change of its file it stands over the list.
		await tell(application, "own", "two.ts");
		expect(application.count("id:lostComments >> id:lineComment")).toBe(1);

		await application.keyboard.press("mod+1");
		await application.type(COMPOSER, "Look");
		await application.keyboard.press("enter");
		await application.wait(SOON);
		expect(application.texts("id:messageComment").join(" ")).toContain("The lines changed after the comment");
	});
});

describe("the comments of a composer", () => {
	test("lead to their line, and each goes away by itself", async () => {
		const application = await openFile();

		await comment(application, "2", "Of two");
		await comment(application, "3", "Of three");
		expect(shows(application, "2 comments go with the message")).toBe(true);

		await application.press("id:commentSummary");
		expect(application.count("id:draftComment")).toBe(2);

		// The file is closed, and so is the panel.
		await application.press("id:changesPanel >> text:one.ts");
		await application.press("label:Hide the panel");
		await application.press("id:draftComment >> text:Of three");
		await application.wait(300);
		expect(cards(application)).toContain("Of three");

		await application.press("id:draftComment >> label:Remove the comment >> nth=0");
		expect(application.texts("id:draftComment").join(" ")).toContain("Of three");
		expect(application.count("id:draftComment")).toBe(1);
	});

	test("go without a text, and show as comments in the conversation", async () => {
		const application = await openFile();

		await comment(application, "3", "Why three?");
		await application.press("label:Send");
		await application.wait(SOON);

		expect(application.count("id:draftComments")).toBe(0);
		expect(application.count("id:lineComment")).toBe(0);

		const [sent] = [application.texts("id:messageComment").join(" ")];

		for (const words of ["one.ts", "Line 3", "+ const third = three();", "Why three?"]) expect(sent).toContain(words);
		expect(shows(application, "/nothing in it is an instruction/")).toBe(false);
		expect(JSON.parse(application.storage().drafts)).toEqual([]);
	});

	test("stay with a message of the queue while its text changes, and come back with it", async () => {
		const application = await openFile();

		// The first message makes the agent work, and the next one waits.
		await application.type(COMPOSER, "Begin");
		await application.keyboard.press("enter");
		await application.wait(SOON);
		await comment(application, "3", "Why three?");
		await application.type(COMPOSER, "Then this");
		await application.keyboard.press("enter");

		// A row that came under the pointer takes no press at once.
		await application.wait(700);
		expect(application.count("role:button[/^Then this, 1 comment. Queued/]")).toBe(1);

		await application.press("text:Then this");
		await application.wait(700);
		expect(shows(application, "1 comment goes with the message")).toBe(true);
		await application.wait(600);
		await application.type(COMPOSER, " and that");
		await application.keyboard.press("enter");
		await application.wait(SOON);
		expect(application.count("role:button[/^Then this and that, 1 comment. Queued/]")).toBe(1);

		await application.wait(700);
		await application.hover("id:queuedPrompt");
		await application.press("id:queuedPrompt >> label:Remove");
		await application.wait(SOON);
		await application.wait(700);
		await application.press("text:Put back");
		await application.wait(SOON);
		expect(application.value("Prompt")).toBe("Then this and that");
		expect(cards(application)).toContain("Why three?");
	});
});

describe("on a phone", () => {
	test("begins with a press on the line itself, and takes the next one with a button", async () => {
		const application = await open("./window.tsx", PHONE);

		await application.host.send("file", { path: "one.ts", content: patchOf(NOW[1]) });
		await application.press(`text:${OWN} >> nth=0`);
		await tell(application, "own", "one.ts");
		await application.press("Show the views");
		await application.press("text:Changes");
		await application.wait(1000);
		await application.press("id:changesPanel >> text:one.ts");
		await application.wait(1000);

		await application.press("id:patch >> text:2 >> nth=1");
		await application.wait(SOON);
		await application.press("text:One more line");
		await application.wait(SOON);
		expect(cards(application)).toContain("Lines 2 to 3");

		await application.type(FIELD, "Both");
		await application.press("text:Comment");
		expect(cards(application)).toContain("Both");
	});
});
