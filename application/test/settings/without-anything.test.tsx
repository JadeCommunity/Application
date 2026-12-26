import { expect, open, test } from "nsh/test";

const openPage = async (page: string) => {
	const application = await open("./without-anything.tsx", { platform: "macos", width: 1200, height: 780 });

	await application.keyboard.press("mod+,");
	await application.press(`role:tab[${page}]`);

	return application;
};

test("says what a project is while there are none, and goes to the first one", async () => {
	const application = await openPage("Projects");

	expect(application.shows("No projects yet")).toBe(true);
	expect(application.shows("Add a project")).toBe(false);

	await application.press("Choose a folder…");
	expect(application.shows("No projects yet")).toBe(false);
});

test("says that no session can start without a plugin", async () => {
	const application = await openPage("Plugins");

	expect(application.shows("No plugins")).toBe(true);
});

test("has no button for a folder on a phone, and says where to add a project", async () => {
	const application = await open("./without-anything.tsx", { platform: "android", width: 393, height: 852 });

	await application.press("Settings");
	await application.press("Projects");
	expect(application.shows("id:emptyState >> text:/Add one in Jade on that computer/")).toBe(true);
	expect(application.shows("Choose a folder…")).toBe(false);
});
