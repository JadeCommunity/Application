import { expect, open, test } from "nsh/test";

/** These tests run with a program that ends at once, and `devenv tasks run application:host-test` sets it. */
test("says why no host started, and tries again", async () => {
	const application = await open("./window.tsx", { platform: "macos", width: 800, height: 600 });

	await application.waitFor("text:notStarted");
	expect(application.shows("text:the host is broken")).toBe(true);
	expect(application.shows("text:/jade\\/logs\\/host\\.log$/")).toBe(true);

	await application.press("label:Try again");
	await application.waitFor("text:connecting");
	await application.waitFor("text:notStarted");
});
