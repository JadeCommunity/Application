import type { App } from "nsh/test";

import { open, test } from "nsh/test";

const say = (name: string, application: App, selector: string) =>
	console.warn(name, JSON.stringify(application.layout(selector)));

test("a popover in the header", async () => {
	const application = await open("./popover-in-header.tsx");

	for (const name of ["header", "page"]) {
		await application.press(`id:${name}`);
		await application.wait(800);
		say(`${name} button`, application, `id:${name}`);
		say(`${name} card`, application, `id:${name}-card`);
		await application.press(`id:${name}`);
		await application.wait(800);
	}
});

for (const uiScale of [1, 1.2])
	test(`the bottom of a page in a split view at ${uiScale}`, async () => {
		const application = await open("./zoom-in-split.tsx", { uiScale });
		await application.wait(700);
		say("bottom", application, "id:bottom");
	});

test("writing in a split view", async () => {
	const application = await open("./type-in-split.tsx");
	await application.wait(500);
	await application.type("Search", "abc");
});
