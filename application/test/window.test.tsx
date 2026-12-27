import { expect, open, test } from "nsh/test";

// The middle of the window's buttons, which back and forward, the button of the sidebar and the breadcrumb share (D-0109).
import { PANEL_HEADER_MIDDLE as LINE } from "../src/components/molecules/panel-header/measures";
import { pressRun } from "./sessions/runs";

const LANGUAGES = [
	{
		locale: "en-US",
		waiting: "Waiting for you",
		hide: "Hide the sidebar",
		back: "Back",
		show: "Show the sidebar",
		resize: "Resize the sidebar",
		newSession: "New session",
		search: "Search sessions",
		prompt: "Prompt",
	},
	{
		locale: "pt-BR",
		waiting: "Aguardando você",
		hide: "Ocultar a barra lateral",
		back: "Voltar",
		show: "Mostrar a barra lateral",
		resize: "Redimensionar a barra lateral",
		newSession: "Nova sessão",
		search: "Buscar sessões",
		prompt: "Prompt",
	},
];

// Without a window NSH does not tell that a text is cut.
test("shows the names of a session in full only where one is cut", async () => {
	const application = await open("./sessions/crowded.tsx", {
		width: 720,
		height: 480,
		localeSettings: { languages: ["en-US"] },
	});

	await application.setViewport(720, 480);

	const title = "Corrigir a sessão que expira enquanto a pessoa ainda escreve uma mensagem longa";
	const project = "customer-identity-and-access-management";
	const host = "build-server-for-continuous-integration.internal.example.com";
	const row = `text:${title}\n${project} · ${host}`;
	const path = `text:${project} / ${title}`;

	await application.press(`text:${title}`);
	await application.hover(`text:${host}`);
	await application.waitFor(row);
	expect(application.layout(row)).toMatchObject({ clipped: false });

	await application.hover("text:/");
	await application.waitFor(path);
	expect([application.count(row), application.layout(path)?.clipped]).toEqual([0, false]);

	await application.hover("text:Short");
	await application.wait(1000);
	expect(application.count("text:Short\nApplication · MacBook Pro")).toBe(0);

	await application.press("text:Short");
	await application.hover("text:/");
	await application.wait(1000);
	expect(application.count("text:Application / Short")).toBe(0);
});

test("repeats the words about a command over it only where the line cuts them", async () => {
	const application = await open("./sessions/wide.tsx", { width: 720, height: 780 });
	const line = "label:/^Run the tests of every component/";

	await application.setViewport(720, 780);
	await application.press("text:Whole commands");
	await pressRun(application);

	await application.press("role:button[Run the tests: bun, tail]");
	expect(application.count("id:commandWords")).toBe(0);
	await application.press("role:button[Run the tests: bun, tail]");

	await application.press(line);
	expect(application.count("id:commandWords")).toBe(1);
	expect(application.layout("id:commandWords")).toMatchObject({ clipped: false });

	await application.setViewport(1400, 780);
	await application.waitFor("id:commandWords", { state: "gone" });
	expect(application.shows("text:bun test")).toBe(true);
});

test("shows the names of a session of the command center in full only where one is cut", async () => {
	const application = await open("./sessions/crowded.tsx", { localeSettings: { languages: ["en-US"] } });

	const title = "Corrigir a sessão que expira enquanto a pessoa ainda escreve uma mensagem longa";
	const project = "customer-identity-and-access-management";
	const host = "build-server-for-continuous-integration.internal.example.com";

	for (const [search, tooltip] of [
		["corrigir", `${title}\n${project}`],
		["internal.example", `${title}\n${project} · ${host}`],
	]) {
		await application.keyboard.press("mod+k");
		await application.type("Search sessions and commands", search);
		await application.hover("role:option");
		await application.waitFor(`text:${tooltip}`);
		expect(application.layout(`text:${tooltip}`)).toMatchObject({ clipped: false });
		await application.keyboard.press("mod+k");
	}

	await application.keyboard.press("mod+k");
	await application.type("Search sessions and commands", "short");
	await application.hover("role:option");
	await application.wait(1000);
	expect(application.count("text:Short\nApplication")).toBe(0);

	await application.press("role:option");
	expect(application.count("label:Command center")).toBe(0);
});

test("tells projects and models apart that look alike, with the keys and with the pointer", async () => {
	const application = await open("./sessions/alike.tsx", { localeSettings: { languages: ["en-US"] } });
	const folder = (parent: string) =>
		`text:application\n/Users/person/Developer/${parent}/customer-identity/services/session-gateway/packages/application`;

	await application.keyboard.press("mod+n");
	await application.press("id:projectPicker");

	// The keys start on "No project", which the new session has.
	await application.keyboard.press("up");
	await application.waitFor(folder("Archive"));
	expect([application.count(folder("Clients")), application.layout(folder("Archive"))?.clipped]).toEqual([0, false]);

	await application.keyboard.press("escape");
	await application.waitFor(folder("Archive"), { state: "gone" });

	await application.press("id:projectPicker");
	await application.hover("role:option[/Clients.customer/]");
	await application.waitFor(folder("Clients"));
	await application.keyboard.press("escape");

	await application.press("id:agentPicker");

	for (const region of ["us-east-1", "eu-west-3"]) {
		const row = application.layout(`id:model-claude-code/${region}`);
		expect([region, (row?.height ?? 0) > 40]).toEqual([region, true]);
	}
});

test("shows the title of a tab in full only where it is cut", async () => {
	const application = await open("./views/window.tsx", { localeSettings: { languages: ["en-US"] } });

	await application.press("label:Show the panel");

	for (const [title, tooltips] of [
		["Files", 0],
		["Simulators and connected devices", 1],
	] as const) {
		if (application.count("role:tab") > 0) await application.press("label:Open a view");

		await application.press(`text:${title}`);
		await application.waitFor(`role:tab[${title}]`);

		// The pointer comes from elsewhere, so that no tooltip shows without its wait.
		await application.hover("label:Prompt");
		await application.wait(500);
		await application.hover(`role:tab[${title}]`);
		await application.wait(1000);
		expect(application.count(`text:${title}`)).toBe(1 + tooltips);
	}
});

// macOS orders the stops of Tab by their place on the screen, and the engine of NSH by the tree.
test("goes from the search into 23 sessions with one Tab, through them with the arrows, and out with another", async () => {
	const application = await open("./sessions/crowded.tsx", { localeSettings: { languages: ["en-US"] } });
	const press = async (...keys: string[]) => {
		for (const key of keys) await application.keyboard.press(key);
	};

	// In a narrow panel the code scrolls sideways, and is one stop more.
	await application.setViewport(1200, 780);
	await application.press("label:Search sessions");
	await press("tab", "down", "down", "enter");
	await application.waitUntil(() => application.count("text:Answered 1") === 2);

	// The stops after the list are the settings, the ring of the context and the prompt.
	await application.press("label:Search sessions");
	await press("tab", "end", "tab", "tab");

	const hasCard = () => application.count("text:Session cost") === 1;

	// The second time shows that Escape left the keyboard on the ring.
	for (let opening = 0; opening < 2; opening += 1) {
		await press("space");
		await application.waitUntil(hasCard);
		await press("escape");
		await application.waitUntil(() => !hasCard());
	}

	// The block of code in the answer has a button that copies it, and the command under it opens.
	await press("tab", "tab", "tab", "a");
	expect(application.value("label:Prompt")).toBe("a");
});

test("goes with Tab from the text to the button that adds images, and then to the one that sends", async () => {
	const application = await open("./sessions/images.tsx", { localeSettings: { languages: ["en-US"] } });
	const press = async (...keys: string[]) => {
		for (const key of keys) await application.keyboard.press(key);
	};

	await application.press("text:Many pictures");
	await application.press("label:Prompt");
	await press("a", "tab", "space");
	await application.waitUntil(() => application.count("id:draftImage") === 3);

	await press("tab", "tab", "space");
	await application.waitUntil(() => application.count("id:draftImage") === 0);
	expect(application.value("label:Prompt")).toBe("");
	expect(application.shows("label:Stop")).toBe(true);
});

// The engine of NSH has no Command+W, and does not keep the focus of a window behind another.
test("closes the settings with Command+W and with their button, and gives the caret back to the composer", async () => {
	const application = await open("../src/samples.tsx", { localeSettings: { languages: ["en-US"] } });
	const settings = application.window("settings");
	const shortcut = () => application.keyboard.press("mod+,");
	const button = () => application.press("label:Settings");
	const keys = () => application.keyboard.press("mod+w");
	const closeButton = () => settings.pressClose();
	await application.press("label:Prompt");

	for (const [key, ask, close] of [
		["a", shortcut, keys],
		["b", shortcut, closeButton],
		["c", button, keys],
		["d", button, closeButton],
	] as const) {
		await ask();
		await application.waitUntil(() => settings.state()?.focused === true);
		await application.keyboard.press("z");

		await close();
		await application.waitUntil(() => settings.state() === null);
		await application.keyboard.press(key);
	}

	expect(application.value("label:Prompt")).toBe("abcd");
});

test("leaves the keyboard on the button of the settings that opened them", async () => {
	const application = await open("../src/samples.tsx", { localeSettings: { languages: ["en-US"] } });
	const settings = application.window("settings");

	// From the search to the last stop of the sidebar, past the list of the sessions.
	await application.press("label:Search sessions");
	for (let stop = 0; stop < 2; stop += 1) await application.keyboard.press("tab");

	for (let time = 0; time < 2; time += 1) {
		await application.keyboard.press("space");
		await application.waitUntil(() => settings.state()?.focused === true);

		await application.keyboard.press("mod+w");
		await application.waitUntil(() => settings.state() === null);
	}

	expect(application.value("label:Prompt")).toBe("");
});

test("tells the tabs of one view apart where their titles are cut, and names the tab that a cross closes", async () => {
	const application = await open("./views/window.tsx", { localeSettings: { languages: ["en-US"] } });
	const name = "Simulators and connected devices";

	await application.press("label:Show the panel");
	await application.press(`text:${name}`);

	for (const number of [2, 3]) {
		await application.press("label:Open a view");
		await application.press(`role:menuitem[${name}]`);
		await application.waitFor(`role:tab[${name} ${number}]`);
	}

	for (const number of [2, 3]) {
		const tab = application.layout(`role:tab[${name} ${number}]`);
		const text = application.layout(`text:${number}`);

		expect(text).toMatchObject({ clipped: false });
		expect((text?.x ?? 0) + (text?.width ?? 0)).toBeLessThan((tab?.x ?? 0) + (tab?.width ?? 0) - 26);
	}

	const [ofTab, ofCross] = [`text:${name} 3`, `text:Close ${name} 3`];

	// From the title to the cross and back, one tooltip at a time.
	for (const [place, shown, hidden] of [
		[`role:tab[${name} 3]`, ofTab, ofCross],
		[`label:Close ${name} 3`, ofCross, ofTab],
		[`role:tab[${name} 3]`, ofTab, ofCross],
	]) {
		await application.hover(place);
		await application.waitFor(shown);
		await application.wait(700);
		expect([application.count(shown), application.count(hidden)]).toEqual([1, 0]);
	}
});

test("keeps the window still while a session works, when the person asks for less motion", async () => {
	for (const reducedMotion of [false, true]) {
		const application = await open("../src/samples.tsx", { width: 1200, height: 780, reducedMotion });

		await application.waitFor("id:workingMark");
		await application.wait(300);
		const first = await application.screenshot();
		await application.wait(230);
		const second = await application.screenshot();
		expect(first.toString() === second.toString()).toBe(reducedMotion);
	}
});

// Run it with `--target macos --headless` to look at the window in both languages and appearances.
for (const { locale, ...texts } of LANGUAGES)
	for (const colorScheme of ["light", "dark"] as const) {
		test(`draws the window in ${locale} and ${colorScheme}: open, with a tooltip, in use, at its narrowest and closed`, async () => {
			const application = await open("../src/samples.tsx", {
				width: 1200,
				height: 780,
				colorScheme,
				locale,
				// A real window reads the languages of this machine unless the test names them.
				localeSettings: { languages: [locale] },
			});
			const capture = (name: string) => application.screenshot(`.nsh/shell-${locale}-${colorScheme}-${name}.png`);
			const middle = (selector: string) => {
				const frame = application.layout(selector);

				return frame === null ? null : frame.y + frame.height / 2;
			};

			await application.waitFor(texts.waiting);
			expect([middle(`label:${texts.back}`), middle(`label:${texts.hide}`), middle("text:/")]).toEqual([
				LINE,
				LINE,
				LINE,
			]);

			await capture("open");

			await application.hover(`label:${texts.newSession}`);
			await application.waitFor(`text:${texts.newSession}`);
			await application.wait(300);
			await capture("tooltip");

			// The composer has the pointer and the search the focus, then the keyboard goes on to the list and in it.
			await application.press(`label:${texts.search}`);
			await application.hover(`label:${texts.prompt}`);
			await application.wait(300);
			await capture("fields");

			for (const key of ["tab", "down"]) {
				await application.keyboard.press(key);
				await capture(`keyboard-${key}`);
			}

			await application.drag(`label:${texts.resize}`, { x: -80 });
			await application.wait(300);
			await capture("narrowest");

			await application.press(texts.hide);
			expect([middle(`label:${texts.show}`), middle("text:/")]).toEqual([LINE, LINE]);
			await capture("closed");
		});
	}

// Without a real window NSH keeps a tooltip inside the viewport. macOS lets it hang outside, where the screen has room.
for (const { locale, show, hide, open: openView } of [
	{ locale: "en-US", show: "Show the panel", hide: "Hide the panel", open: "Open a view" },
	{ locale: "pt-BR", show: "Mostrar o painel", hide: "Ocultar o painel", open: "Abrir uma visualização" },
])
	test(`keeps the tooltips of the buttons at the right inside the window in ${locale}`, async () => {
		const application = await open("./views/window.tsx", { locale, localeSettings: { languages: [locale] } });

		await application.setViewport(1200, 780);

		for (const [button, last] of [
			[show, "⌥⌘B"],
			[hide, "⌥⌘B"],
			[openView, openView],
		]) {
			await application.hover(`label:${button}`);
			await application.waitFor(`text:${button}`);

			const text = application.layout(`text:${last}`);
			expect((text?.x ?? 0) + (text?.width ?? 0)).toBeLessThan(1200 - 8);

			if (button === show) await application.press(`label:${show}`);
		}
	});

test("keeps the tooltip of the settings inside the window, in the corner where their button is", async () => {
	const application = await open("../src/samples.tsx", { width: 1200, height: 780 });

	await application.hover("label:Settings");
	await application.waitFor("text:Settings");

	const button = application.layout("label:Settings");
	const tooltip = application.layout("text:Settings");
	expect(tooltip?.y).toBeLessThan(button?.y ?? 0);
	expect(tooltip?.x).toBeGreaterThan(button?.x ?? 0);
});

// Without a window NSH has no keys that move the caret.
test("keeps the caret in sight in the long text of a link, and shows the notice until the person moves it", async () => {
	const application = await open("./links/window.tsx", { localeSettings: { languages: ["en-US"] } });
	const top = () => application.layout("label:Prompt")?.y ?? 0;
	const lines = 60;
	const parameters = new URLSearchParams({ project: "Host", prompt: "A line.\n".repeat(lines).trim() });

	await application.setViewport(720, 480);
	await application.type("id:link", `jade://new-session?${parameters.toString()}`);
	await application.submit("id:link");

	const start = top();
	expect(start).toBeGreaterThan(0);

	await application.press("id:draftRow");
	expect(top()).toBe(start);

	await application.keyboard.press("up");
	expect(top()).toBeLessThan(480 - (lines - 2) * 20);

	await application.keyboard.press("mod+up");
	expect(top()).toBeGreaterThan(0);

	await application.keyboard.press("mod+down");
	expect(top()).toBeLessThan(480 - (lines - 1) * 20);

	// The caret is then in the 20th line.
	for (let line = 0; line < 40; line += 1) await application.keyboard.press("up");
	expect(top() + 19 * 20).toBeGreaterThan(LINE);
});

// Only a real window takes its time to tell NSH the appearance of the system.
test("goes back to the appearance of the system at once, and keeps it", async () => {
	const application = await open("../src/samples.tsx", { localeSettings: { languages: ["en-US"] } });
	const background = () => application.viewStyle("id:composer")?.backgroundColor;
	const system = background();

	await application.keyboard.press("mod+,");
	await application.press("role:tab[Appearance]");
	await application.press("role:radio[Light]");

	if (background() === system) await application.press("role:radio[Dark]");

	await application.wait(500);
	expect(background()).not.toBe(system);

	await application.press("role:radio[System]");
	await application.wait(50);

	// NSH follows the system again in this time.
	for (let step = 0; step < 30; step += 1) {
		expect(background()).toBe(system);
		await application.wait(50);
	}
});
