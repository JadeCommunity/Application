import type { Message, Region, Settings, Variant } from "./protocol";
// Runs in the test that verify.ts writes: it opens the application and gives the steps what they use.
import type { App, Clock, OpenOptions } from "nsh/test";

import { expect, open, test } from "nsh/test";

import { MESSAGE_PREFIX, SHEET_FRAMES } from "./protocol";

export type Tools = {
	application: App;
	expect: typeof expect;

	/** The text of a key of `locales/` in the language of the run. */
	t: (key: string, values?: Record<string, string>) => string;

	/** The selector of the view whose accessibility label is that text. */
	label: (key: string) => string;

	/** Writes a picture of the main window, or of the one with that identifier, once it is quiet. */
	shot: (name: string, window?: string) => Promise<void>;

	/** Runs an action, and takes the frames of what moves in the `milliseconds` after it. */
	record: (name: string, milliseconds: number, action: () => Promise<void>) => Promise<void>;
};

/** The selectors of what moves while nothing happens, which a comparison leaves out. */
const ALWAYS_MOVING = ["id:workingMark"];

/** How long a recording takes to begin after the window opens. */
const RECORDER_MILLISECONDS = 1500;

/** How long a step takes to reach the application. */
const PRESS_MILLISECONDS = 300;

function tell(message: Message) {
	// eslint-disable-next-line no-console -- The log is the only way out of the engine that runs a test.
	console.log(MESSAGE_PREFIX + JSON.stringify(message));
}

async function openVariant(settings: Settings, variant: Variant): Promise<App> {
	if (settings.attached) {
		const application = await open(settings.entry);
		await application.setColorScheme(variant.appearance);

		return application;
	}

	const options: OpenOptions = {
		platform: "macos",
		width: settings.width,
		height: settings.height,
		colorScheme: variant.appearance,
		reducedMotion: settings.lessMotion,
		locale: variant.language === "en" ? "en-US" : variant.language,

		// A real window reads the languages of this machine unless the test names them.
		localeSettings: { languages: [variant.language] },

		// Only a clock of its own can stand still while a frame is taken.
		clock: settings.frames instanceof Object ? {} : undefined,
	};

	const application = await open(settings.entry, options);

	// A real window opens at the size that the application gives it, whatever the options say.
	await application.setViewport(settings.width, settings.height);

	return application;
}

function createTools(application: App, settings: Settings, variant: Variant): Tools {
	const suffix = `${variant.language}-${variant.appearance}`;

	const t = (key: string, values: Record<string, string> = {}) => {
		const text = variant.texts[key];

		if (text === undefined) throw new Error(`locales/ has no text ${key} in ${variant.language}`);

		return text.replaceAll(/%\{(\w+)\}/g, (place, name: string) => values[name] ?? place);
	};

	const label = (key: string) => `label:${t(key)}`;

	const moving = () => {
		const scale = application.window("main").state()?.scaleFactor ?? 1;

		const regions: Region[] = [];

		for (const selector of ALWAYS_MOVING)
			for (let index = 0; index < application.count(selector); index += 1) {
				const frame = application.layout(`${selector} >> nth=${index}`);

				if (frame === null) continue;

				regions.push({
					x: Math.floor((frame.x - 1) * scale),
					y: Math.floor((frame.y - 1) * scale),
					width: Math.ceil((frame.width + 2) * scale),
					height: Math.ceil((frame.height + 2) * scale),
				});
			}

		return regions;
	};

	const shot = async (state: string, window = "main") => {
		if (settings.folder === null) return;

		await application.window(window).screenshot(`${settings.folder}/${state}-${suffix}.png`);

		// What always moves is in the main window, and its places are those of that window.
		tell({ kind: "shot", name: `${state}-${suffix}`, moving: window === "main" ? moving() : [] });
	};

	const film = async (name: string, milliseconds: number, action: () => Promise<void>) => {
		// A picture waits until the last motion has come to rest. A press would wait for it too, and start this one late.
		await application.screenshot();

		const start = Date.now();
		await action();
		await application.wait(Math.max(0, start + milliseconds + PRESS_MILLISECONDS - Date.now()));
		tell({ kind: "record", name, start, end: Date.now() });
	};

	/** The clock stands still while a frame is taken, so the frames are an equal time apart, however long each takes. */
	const step = async (clock: Clock, folder: string, name: string, end: number, action: () => Promise<void>) => {
		const take = (moment: number) => application.window("main").screenshot(`${folder}/${name}.${moment}.png`);

		await take(0);
		clock.pause();
		await action();

		for (let frame = 1, last = 0; frame < SHEET_FRAMES; frame += 1) {
			const moment = Math.round((end * frame) / (SHEET_FRAMES - 1));
			await clock.runFor(moment - last);
			await take(moment);
			last = moment;
		}

		clock.resume();
		tell({ kind: "record", name, start: 0, end });
	};

	const record = async (motion: string, milliseconds: number, action: () => Promise<void>) => {
		const { frames } = settings;
		const name = `${motion}-${suffix}`;

		if (application.clock && frames instanceof Object)
			return step(application.clock, frames.folder, name, milliseconds, action);

		return film(name, milliseconds, action);
	};

	return { application, expect, t, label, shot, record };
}

export function verify(steps: (tools: Tools) => Promise<void>, settings: Settings) {
	for (const variant of settings.variants)
		test(
			`${variant.language}, ${variant.appearance}`,
			async () => {
				const application = await openVariant(settings, variant);

				if (settings.frames === "filmed") await application.wait(RECORDER_MILLISECONDS);

				await steps(createTools(application, settings, variant));
			},
			settings.timeout,
		);
}
