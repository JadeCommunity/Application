import type { App } from "nsh/test";

import { ellipsisIcon } from "@jade/icons";
import { expect, open, test } from "nsh/test";

const MORE = "label:Show the rest of the path";

const RELEASE = "Prepare the next release of the application";
const REVIEW = "Review the pull requests of the plugins";
const CHECKS = "Follow the checks of the host";
const LOG = "Read the log of the slowest machine";

/** Opens a path of so many places, in a room of so many points. */
async function openPath(depth: number, width: number): Promise<App> {
	const application = await open("./breadcrumbs.tsx", { platform: "macos", width: 1000, height: 400 });

	await application.host.send("depth", depth);
	await application.host.send("width", width);

	return application;
}

/** The titles that show, with dots in the place of the hidden ones. */
const shown = (application: App) => application.texts("id:room").join("").replace(ellipsisIcon, "…").split("/");

const place = (application: App) => application.accessibility("role:header")?.name;

for (const { depth, width, titles } of [
	{ depth: 1, width: 90, titles: ["●Jade"] },
	{ depth: 3, width: 900, titles: ["●Jade", RELEASE, REVIEW] },
	{ depth: 3, width: 330, titles: ["●Jade", RELEASE, REVIEW] },
	{ depth: 3, width: 260, titles: ["●Jade", "…", REVIEW] },
	{ depth: 3, width: 160, titles: ["●…", REVIEW] },
	{ depth: 6, width: 900, titles: ["●Jade", RELEASE, REVIEW, CHECKS, "Measure the start", LOG] },
	{ depth: 6, width: 560, titles: ["●Jade", "…", CHECKS, "Measure the start", LOG] },
	{ depth: 6, width: 300, titles: ["●Jade", "…", LOG] },
])
	test(`shows what a path of ${depth} places has room for in ${width} points`, async () => {
		const application = await openPath(depth, width);

		expect(shown(application)).toEqual(titles);
		expect(application.layout("role:header")?.clipped).toBe(false);
	});

test("has a short title of the place where the person is whole, and cuts the long ones before it", async () => {
	const application = await openPath(3, 900);

	await application.host.send("last", "Middle");
	const whole = application.layout("role:header")?.width;

	await application.host.send("width", 250);
	expect(shown(application)).toEqual(["●Jade", RELEASE, "Middle"]);
	expect(application.layout("role:header")?.width).toBe(whole);
});

test("goes back to a place by pointer and by keyboard, and never to where the person is", async () => {
	const application = await openPath(6, 900);
	const links = () => application.count("role:link");

	expect(links()).toBe(4);

	await application.press(`role:link[${CHECKS}]`);
	expect([place(application), links()]).toEqual([CHECKS, 2]);

	await application.keyboard.press("tab");
	await application.keyboard.press("enter");
	expect([place(application), links()]).toEqual([RELEASE, 0]);
});

test("lists the places without room, and goes back to one of them", async () => {
	const application = await openPath(6, 300);

	await application.press(MORE);
	expect(
		Array.from({ length: 4 }, (_, index) => application.accessibility(`role:menuitem >> nth=${index}`)?.name),
	).toEqual([RELEASE, REVIEW, CHECKS, "Measure the start"]);

	await application.press(`role:menuitem[${REVIEW}]`);
	expect([place(application), application.count("role:menuitem")]).toEqual([REVIEW, 0]);
});

test("opens that list by keyboard, with what leads nowhere dimmed in it", async () => {
	const application = await openPath(3, 160);

	await application.keyboard.press("tab");
	await application.keyboard.press("enter");
	expect(application.accessibility("role:menuitem[Jade]")?.disabled).toBe(true);

	await application.keyboard.press("enter");
	expect(place(application)).toBe(RELEASE);
});
