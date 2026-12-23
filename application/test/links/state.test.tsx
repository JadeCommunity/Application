import type { AccessibilityNode, App, OpenOptions } from "nsh/test";

import { linkIcon } from "@jade/icons";
import { expect, open, test } from "nsh/test";

import { createLinks } from "../../src/links/state";
import { createNavigation } from "../../src/navigation/state";
import { createDrafts } from "../../src/sessions/drafts";
import { sessions } from "../../src/sessions/fixtures";
import { createSamples } from "../../src/sessions/samples";
import { createSessions } from "../../src/sessions/state";
import { defaultThemes } from "../../src/themes/theme";
import { contrast } from "../colors";
import { NO_CLAIM } from "../host/no-claim";

const TEXT = "Read the runner.\n\nThen say what is missing.";
const NOTICE = "This text came from a link";

function newSession(prompt: string, project = "Host"): string {
	return `jade://new-session?${new URLSearchParams({ project, prompt }).toString()}`;
}

function openApplication(options?: OpenOptions): Promise<App> {
	return open("../../src/samples.tsx", { platform: "macos", width: 1200, height: 780, ...options });
}

/** The views that screen readers find. */
function readable(node: AccessibilityNode | null): AccessibilityNode[] {
	return node === null ? [] : [node, ...node.children.flatMap(readable)];
}

/** The names of the sessions that the sidebar marks as open. */
function selected(application: App): string[] {
	return readable(application.accessibility()).flatMap((view) => (view.selected ? [view.name] : []));
}

test("opens a session with the link that starts the application", async () => {
	const application = await openApplication({ urlScheme: "jade://session/threat-model" });

	expect(selected(application)).toHaveLength(1);
	expect(selected(application)[0]).toMatch("Update the threat model");
	expect(application.shows("Done. It names Host and Plugins now.")).toBe(true);
});

test("opens a session while the application runs, and keeps the draft of the one that was open", async () => {
	const application = await openApplication();

	await application.type("Prompt", "Half a sentence");
	await application.openWithUrl("jade://session/runner");
	expect(application.shows("Start with the runner.")).toBe(true);

	// The person goes on typing, and the keys reach no composer.
	for (const key of ["o", "k", "enter"]) await application.keyboard.press(key);

	expect(application.value("Prompt")).toBe("");
	expect(application.count("text:ok")).toBe(0);

	await application.openWithUrl("jade://session/shell");
	expect(application.value("Prompt")).toBe("Half a sentence");
});

test("fills in a new session with the link that starts the application, and sends it only with the button", async () => {
	const application = await openApplication({ urlScheme: newSession(TEXT) });

	expect(application.shows(NOTICE)).toBe(true);
	expect(application.value("Prompt")).toBe(TEXT);
	expect(selected(application)).toEqual(["New session. Host, Pi on MacBook Pro"]);

	await application.submit("Prompt");
	expect(application.shows(NOTICE)).toBe(true);

	await application.press("Send");
	expect(application.shows(NOTICE)).toBe(false);
	expect(selected(application)).toHaveLength(1);
	expect(selected(application)[0]).toMatch("Read the runner.");
	expect(application.value("Prompt")).toBe("");
});

test("describes the prompt by the notice, for the person who reaches it without seeing that", async () => {
	const application = await openApplication({ urlScheme: newSession(TEXT) });
	const description = () => readable(application.accessibility()).find((view) => view.name === "Prompt")?.description;

	expect(description()).toMatch(NOTICE);
	expect(description()).toMatch("Read all of it, then send it with the button.");

	await application.press("Discard the text");
	expect(description() ?? "").toBe("");
});

for (const colorScheme of ["light", "dark"] as const)
	test(`marks the notice with an icon in the attention color, in ${colorScheme}`, async () => {
		const application = await openApplication({ colorScheme, urlScheme: newSession(TEXT) });
		const { attention, background } = defaultThemes[colorScheme].colors;

		expect(application.spanStyle(`text:${linkIcon}`).color).toBe(`${attention}ff`);
		expect(contrast(attention, background)).toBeGreaterThan(3);
	});

test("puts the button that sends under the whole text of the link", async () => {
	const application = await openApplication({ urlScheme: newSession("One line of it.\n".repeat(200).trim()) });
	const prompt = application.layout("label:Prompt");
	const send = application.layout("label:Send");

	expect(prompt?.height).toBeGreaterThan(200 * 14);
	expect(send?.y).toBeGreaterThanOrEqual((prompt?.y ?? 0) + (prompt?.height ?? 0));
});

test("keeps the drafts of a session and of a new one apart, and goes back to the new one", async () => {
	const application = await openApplication();

	await application.type("Prompt", "Half a sentence");
	await application.openWithUrl(newSession(TEXT));
	expect(application.value("Prompt")).toBe(TEXT);

	await application.press("Draw the shell on NSH");
	expect(application.value("Prompt")).toBe("Half a sentence");

	await application.press("New session");
	expect(application.value("Prompt")).toBe(TEXT);

	await application.press("Discard the text");
	expect(application.value("Prompt")).toBe("Half a sentence");
	expect(selected(application)[0]).toMatch("Draw the shell on NSH");

	await application.press("New session");
	expect(application.shows(NOTICE)).toBe(false);
});

for (const [answer, kept] of [
	["Keep my text", TEXT],
	["Replace", "Another text"],
])
	test(`asks before a link replaces the text of a new session: ${answer}`, async () => {
		const application = await openApplication({ urlScheme: newSession(TEXT) });
		application.onDialog(() => answer);

		await application.openWithUrl(newSession("Another text"));
		expect(application.dialogs()).toHaveLength(1);
		expect(JSON.stringify(application.dialogs())).not.toContain("Another text");
		expect(application.value("Prompt")).toBe(kept);
	});

test("does not ask when the link is the same, or when the text is empty", async () => {
	const application = await openApplication({ urlScheme: newSession(TEXT) });

	await application.openWithUrl(newSession(TEXT));
	await application.clear("Prompt");
	await application.openWithUrl(newSession("Another text"));
	expect(application.dialogs()).toEqual([]);
	expect(application.value("Prompt")).toBe("Another text");
});

test("drops the links that come while a question waits", async () => {
	const drafts = createDrafts();
	const navigation = createNavigation();
	const answers: ((replaces: boolean) => void)[] = [];

	const links = createLinks(
		createSessions(createSamples(sessions)),
		drafts,
		navigation,
		() => new Promise((resolve) => answers.push(resolve)),
	);

	await links.open(newSession(TEXT));
	const question = links.open(newSession("Another text"));

	for (const link of [newSession("A third text"), "jade://session/runner", "jade://nothing"]) await links.open(link);

	expect(answers).toHaveLength(1);
	expect([drafts.newSession()?.prompt, navigation.newSession(), links.message()]).toEqual([TEXT, true, undefined]);

	answers[0](true);
	await question;
	expect(drafts.newSession()?.prompt).toBe("Another text");

	await links.open("jade://session/runner");
	expect(navigation.session()).toBe("runner");
});

test("drops a link that comes while the person decides about the text that they changed", async () => {
	const drafts = createDrafts();
	const navigation = createNavigation();
	const answers: ((loses: boolean) => void)[] = [];

	const links = createLinks(
		createSessions(createSamples(sessions)),
		drafts,
		navigation,
		() => new Promise((resolve) => answers.push(resolve)),
	);

	await links.open(newSession(TEXT));
	drafts.newSession.update((draft) => draft && { ...draft, prompt: "My own words" });

	const question = links.discard();
	await links.open(newSession("Another text"));
	expect([answers.length, drafts.newSession()?.prompt]).toEqual([1, "My own words"]);

	answers[0](true);
	await question;
	expect([drafts.newSession(), navigation.newSession()]).toEqual([undefined, false]);
});

for (const { locale, prompt, discard, notice, title, keep, confirm } of [
	{
		locale: "en-US",
		prompt: "Prompt",
		discard: "Discard the text",
		notice: NOTICE,
		title: "Discard the text of the new session?",
		keep: "Keep my text",
		confirm: "Discard",
	},
	{
		locale: "pt-BR",
		prompt: "Prompt",
		discard: "Descartar o texto",
		notice: "Este texto veio de um link",
		title: "Descartar o texto da nova sessão?",
		keep: "Manter meu texto",
		confirm: "Descartar",
	},
])
	test(`asks before it discards what the person wrote after the text of a link, in ${locale}`, async () => {
		const application = await openApplication({ locale, urlScheme: newSession(TEXT) });
		await application.type(prompt, "\n\nMy own words");

		application.onDialog(() => keep);
		await application.press(discard);
		expect(application.dialogs()).toMatchObject([{ title, buttons: [keep, confirm] }]);
		expect([application.shows(notice), application.value(prompt)]).toEqual([true, `${TEXT}\n\nMy own words`]);

		application.onDialog(() => confirm);
		await application.press(discard);
		expect([application.shows(notice), application.value(prompt)]).toEqual([false, ""]);
	});

test("discards the text of a link at once while it is as it came, or empty, and gives the keyboard to the composer", async () => {
	const application = await openApplication();

	for (const text of [TEXT, ""]) {
		await application.openWithUrl(newSession(TEXT));

		if (text === "") await application.clear("Prompt");

		await application.press("Discard the text");
		expect(application.shows(NOTICE)).toBe(false);

		await application.keyboard.press("k");
		expect(application.value("Prompt")).toBe("k");
		await application.clear("Prompt");
	}

	expect(application.dialogs()).toEqual([]);
});

for (const { locale, close, messages } of [
	{
		locale: "en-US",
		close: "Close",
		messages: {
			"jade://settings": "Jade cannot open this link. It is damaged, or it needs another version of Jade.",
			"jade://session/gone": "The session of this link is not in Jade. It may have been deleted.",
			[newSession("Go", "/Users/person/.ssh")]:
				"Jade has no session in the project of this link. Open the link again when that project has one.",
			[newSession("a".repeat(4001))]:
				"The text of this link is longer than 4,000 characters, so Jade did not open it. Ask whoever sent it for a shorter one.",
			[newSession("Go\u200B")]:
				"This link has text that you would not see, so Jade did not open it. Ask whoever sent it for plain text.",
			"jade://install-plugin?source=https://example.com":
				"This version of Jade cannot install a plugin from a link. Nothing was downloaded.",
			"jade://pair?secret=once": "This version of Jade cannot pair with a host. Nothing of the link was kept.",
			"jade://plugin/github/issues": "This version of Jade cannot open a link of a plugin.",
		},
	},
	{
		locale: "pt-BR",
		close: "Fechar",
		messages: {
			[newSession("Go", "Nowhere")]:
				"O Jade não tem nenhuma sessão no projeto deste link. Abra o link de novo quando o projeto tiver uma.",
			[newSession("a".repeat(4001))]:
				"O texto deste link tem mais de 4.000 caracteres, então o Jade não o abriu. Peça um mais curto a quem enviou.",
			[newSession("Go\u200B")]:
				"Este link tem texto que você não veria, então o Jade não o abriu. Peça o texto simples a quem enviou.",
			"jade://session/gone": "A sessão deste link não está no Jade. Ela pode ter sido excluída.",
		},
	},
])
	test(`says why a link opens nothing, and leaves the rest as it was, in ${locale}`, async () => {
		const application = await openApplication({ locale });
		await application.type("Prompt", "Half a sentence");

		for (const [link, message] of Object.entries(messages)) {
			await application.openWithUrl(link);
			expect(application.layout(`text:${message}`)).toMatchObject({ clipped: false });
			expect(application.value("Prompt")).toBe("Half a sentence");
			expect(application.shows("The window has two parts:")).toBe(true);

			await application.press(close);
			expect(application.shows(message)).toBe(false);
		}

		expect(application.requests()).toEqual([]);
		expect(application.dialogs()).toEqual([]);
	});

test("ends with its window, so that the next link starts it again", async () => {
	const application = await open("../../src/main.tsx", { platform: "macos", modules: NO_CLAIM });

	await application.window("main").pressClose();
	expect(application.quit()).toBe(true);
});

test("shows the message above what is open, and covers nothing", async () => {
	const application = await openApplication({ urlScheme: newSession(TEXT) });
	const message = "The session of this link is not in Jade. It may have been deleted.";
	const notice = application.layout(`text:${NOTICE}`)?.y ?? 0;

	await application.openWithUrl("jade://session/gone");
	const shown = application.layout(`text:${message}`);
	const moved = application.layout(`text:${NOTICE}`)?.y ?? 0;

	expect(shown).toMatchObject({ clipped: false });
	expect(moved).toBeGreaterThan(notice);
	expect(moved).toBeGreaterThan((shown?.y ?? 0) + (shown?.height ?? 0));

	await application.press("Close");
	expect(application.layout(`text:${NOTICE}`)?.y).toBe(notice);
});

test("gives the caret back to the composer when a press of the pointer closes the message", async () => {
	const application = await openApplication({ urlScheme: "jade://session/gone" });

	await application.press("Close");
	await application.keyboard.press("k");
	expect(application.value("Prompt")).toBe("k");
});

for (const { screen, link, stops } of [
	{ screen: "a session", link: "jade://session/shell", stops: 1 },
	// The bin of the notice comes between them.
	{ screen: "the text of a link", link: newSession(TEXT), stops: 2 },
])
	test(`gives the keyboard to the composer of ${screen} when it closes the message`, async () => {
		const application = await openApplication({ urlScheme: link });
		await application.openWithUrl("jade://session/gone");
		await application.press("Prompt");

		for (let stop = 0; stop < stops; stop += 1) await application.keyboard.press("shift+tab");

		await application.keyboard.press("space");
		expect(application.count("label:Close")).toBe(0);

		await application.keyboard.press("k");
		expect(application.value("Prompt")).toMatch("k");
	});

test("keeps the caret in sight in a text that is longer than the window", async () => {
	const application = await openApplication({
		height: 480,
		urlScheme: newSession("One line of it.\n".repeat(60).trim()),
	});
	const top = () => application.layout("label:Prompt")?.y ?? 0;
	const end = () => top() + (application.layout("label:Prompt")?.height ?? 0);
	const start = top();

	// The caret waits at the end, and the notice stays in sight.
	await application.keyboard.press("mod+n");
	expect(top()).toBe(start);

	await application.keyboard.press("x");
	expect(end()).toBeLessThan(480);
});

test("turns the pages of a long text, wherever the focus is, and shows another text from its start", async () => {
	const application = await openApplication({
		height: 480,
		urlScheme: newSession("One line of it.\n".repeat(60).trim()),
	});
	const top = () => application.layout("label:Prompt")?.y ?? 0;
	const start = top();

	await application.keyboard.press("pagedown");
	expect(top()).toBeLessThan(start - 300);

	await application.keyboard.press("pageup");
	expect(top()).toBe(start);

	await application.keyboard.press("pagedown");
	application.onDialog(() => "Replace");
	await application.openWithUrl(newSession("Another line of it.\n".repeat(60).trim()));
	expect(top()).toBe(start);
});

test("takes the message away when the next link opens something", async () => {
	const application = await openApplication({ urlScheme: "jade://session/gone" });
	const message = "The session of this link is not in Jade. It may have been deleted.";
	expect(application.shows(message)).toBe(true);

	await application.openWithUrl("jade://session/runner");
	expect(application.shows(message)).toBe(false);
});
