import type { App } from "nsh/test";

import { expect, open, test } from "nsh/test";

/**
 * How much the application does for what happens often. The operations are what TSX asks of NSH, which are the same on every
 * machine, and one that draws rows again that did not change has hundreds more of them.
 */

function openApplication(sessions: number): Promise<App> {
	return open("./application.tsx", {
		platform: "macos",
		width: 1200,
		height: 780,
		host: { params: { sessions, settled: 0 } },
	});
}

/** The operations of `step`. */
async function countWork(application: App, step: () => Promise<unknown>): Promise<number> {
	const before = application.workCounts().ops;
	await step();

	return application.workCounts().ops - before;
}

test("a piece of an answer draws only the message that grows", async () => {
	const application = await openApplication(10);
	await application.press("id:answer begins");
	await application.press("id:piece");

	expect(await countWork(application, () => application.press("id:piece"))).toBeLessThan(40);
	expect(application.shows("text:/^and more and more/")).toBe(true);
});

test("a piece of a thought leaves the 40 steps before it alone, also in an open run", async () => {
	const application = await openApplication(10);
	const piece = () => application.press("id:thought goes on");

	await application.press("id:run begins");
	for (let count = 0; count < 20; count += 1) await piece();
	await application.waitFor("id:thoughtExcerpt");
	await application.wait(500);
	const closed = await countWork(application, piece);

	await application.press(`id:runLine >> nth=${application.count("id:runLine") - 1}`);
	await application.wait(500);
	await application.press("id:earlierSteps");
	await application.wait(500);
	expect(application.count("id:step")).toBe(41);

	expect([closed, await countWork(application, piece)].map((operations) => operations < 40)).toEqual([true, true]);
});

test("a key in the search and a turn that starts leave the other rows alone", async () => {
	const application = await openApplication(100);

	// Every session has the letter, so every row stays.
	expect(await countWork(application, () => application.type("label:Search sessions", "s"))).toBeLessThan(150);
	expect(await countWork(application, () => application.press("id:turn starts"))).toBeLessThan(150);
	expect(application.count("role:header[Working]")).toBe(1);
});
