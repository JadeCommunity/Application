import type { App } from "nsh/test";

import { open, test } from "nsh/test";

// Goes through what a person does on a phone, and marks each part in the log for `read-measures.py`. It checks nothing.
//
//   nsh test application/test/phone/measure.test.tsx --target ios --release --fps -v

const WORDS = "The room changes first";
const LONG = 180_000;

const mark = (name: string) => console.warn(`MARK ${name}`);

const back = async (application: App) => {
	await application.drag("id:phoneShell", { x: 330, y: 0 });
	await application.wait(1000);
};

/** Times what a person waits for, in milliseconds, with the way of the test to the phone and back in it. */
const time = async (name: string, action: () => Promise<unknown>) => {
	const start = performance.now();
	await action();
	console.warn(`TIME ${name} ${Math.round(performance.now() - start)}`);
};

test(
	"a phone in the hand of a person",
	async () => {
		const application = await open("./trial.tsx");
		await application.waitFor("Waiting for you");

		mark("the list at rest");
		await application.wait(4000);

		mark("scroll the list");

		for (const distance of [500, 500, -500, -500])
			await application.scroll("text:Active >> nth=0", distance).catch(() => {});

		mark("open 300 entries");
		await time("open 300 entries", async () => {
			await application.press("text:A transcript of 300 entries >> nth=0");
			await application.waitFor("text:/Answer number 30/");
		});

		await application.wait(1500);

		mark("scroll 300 entries");

		for (let index = 0; index < 14; index += 1) await application.scroll("id:transcript", -1400);

		for (let index = 0; index < 14; index += 1) await application.scroll("id:transcript", 1400);

		mark("swipe back");

		for (let index = 0; index < 3; index += 1) {
			await back(application);
			await application.press("text:A transcript of 300 entries >> nth=0");
			await application.wait(1000);
		}

		await back(application);

		mark("an answer streams");
		await application.press("text:An agent that never stops >> nth=0");
		await application.wait(12_000);

		mark("scroll while it streams");
		for (const distance of [-1400, -1400, -1400, 1400, 1400, 1400]) await application.scroll("id:transcript", distance);

		mark("write while it streams");
		await application.press("id:composer");
		await application.wait(1500);

		for (const letter of WORDS) await application.keyboard.press(letter === " " ? "space" : letter.toLowerCase());

		await application.wait(2000);
		console.warn(`WROTE ${application.value("Prompt")}`);

		mark("ten more seconds of it");
		await application.wait(10_000);
		mark("end");
	},
	LONG,
);
