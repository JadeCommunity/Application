import { expect, open, test } from "nsh/test";

// The middle of the window's buttons, which the profile, the sidebar's button and the breadcrumb share (D-0109).
const LINE = 26;

const LANGUAGES = [
	{
		locale: "en-US",
		waiting: "Waiting for you",
		hide: "Hide the sidebar",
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
		show: "Mostrar a barra lateral",
		resize: "Redimensionar a barra lateral",
		newSession: "Nova sessão",
		search: "Buscar sessões",
		prompt: "Prompt",
	},
];

// Run it with `--target macos --headless` to look at the window in both languages and appearances.
for (const { locale, ...texts } of LANGUAGES)
	for (const colorScheme of ["light", "dark"] as const) {
		test(`draws the window in ${locale} and ${colorScheme}: open, with a tooltip, in use, at its narrowest and closed`, async () => {
			const application = await open("../src/index.tsx", {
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
			expect([middle("text:Default"), middle(`label:${texts.hide}`), middle("text:/")]).toEqual([LINE, LINE, LINE]);
			await capture("open");

			await application.hover(`label:${texts.newSession}`);
			await application.waitFor(`text:${texts.newSession}`);
			await application.wait(300);
			await capture("tooltip");

			// The composer has the pointer and the search the focus, then the keyboard goes on to the button and to a session.
			await application.press(`label:${texts.search}`);
			await application.hover(`label:${texts.prompt}`);
			await application.wait(300);
			await capture("fields");

			for (const stop of ["button", "session"]) {
				await application.keyboard.press("tab");
				await capture(`keyboard-${stop}`);
			}

			await application.drag(`label:${texts.resize}`, { x: -40 });
			await application.wait(300);
			await capture("narrowest");

			await application.press(texts.hide);
			expect([middle(`label:${texts.show}`), middle("text:/")]).toEqual([LINE, LINE]);
			await capture("closed");
		});
	}

// Without a real window NSH keeps a tooltip inside the viewport. macOS lets it hang outside, where the screen has room.
test("keeps the tooltip of the settings inside the window, in the corner where their button is", async () => {
	const application = await open("../src/index.tsx", { width: 1200, height: 780 });

	await application.hover("label:Settings");
	await application.waitFor("text:Settings");

	const button = application.layout("label:Settings");
	const tooltip = application.layout("text:Settings");
	expect(tooltip?.y).toBeLessThan(button?.y ?? 0);
	expect(tooltip?.x).toBeGreaterThan(button?.x ?? 0);
});
