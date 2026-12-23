import { expect, open, test } from "nsh/test";

/** These tests run without the program that starts a host, and `devenv tasks run application:host-test` sets where it is. */
test("names the command that builds the host of a new checkout", async () => {
	const application = await open("./main.tsx", { platform: "macos", width: 1200, height: 780 });

	await application.waitFor("text:The host did not start");
	expect(application.texts().some((text) => text.endsWith("To build it, run: devenv tasks run application:host"))).toBe(
		true,
	);

	// Nothing ran, so there is no log to open.
	expect(application.shows("role:button[Open the log]")).toBe(false);
});
