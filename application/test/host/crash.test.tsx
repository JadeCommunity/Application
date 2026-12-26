import { expect, open, test } from "nsh/test";

/**
 * The application as a person has it open while its host dies, against the host of `examples/scripted_host`, which kills
 * itself when a draft on the disk says so. `devenv tasks run application:host-test` gives it a state directory of its own.
 */

const WINDOW = { platform: "macos", width: 1200, height: 780 } as const;

/** A debug host takes some seconds to load its plugin and to bring the sessions to their states. */
const STARTED = { timeout: 30_000 };

const PROMPT = "label:Prompt";

/** The place where the person is, in the header of the panel. */
const PLACE = "role:header[Start with the first step.]";

const FAILURE = "text:/^The host ended again and again\\. The last time: a signal ended the host: 9$/";

test("brings back a host that crashed, and says what is wrong with one that does so each time", async () => {
	const application = await open("./main.tsx", WINDOW);

	await application.waitFor("text:Settled", STARTED);
	await application.press("text:Database");
	await application.waitFor(PLACE);
	expect(application.shows("role:header[Working]")).toBe(true);

	await application.type(PROMPT, "Crash once");

	// The agents ended with the host, so with the next one nothing works.
	await application.waitFor("role:header[Working]", { ...STARTED, state: "gone" });
	expect(application.shows(PLACE)).toBe(true);
	expect(application.value(PROMPT)).toBe("Crash once");

	await application.clear(PROMPT);
	await application.type(PROMPT, "Crash each time");
	await application.waitFor(FAILURE, { timeout: 60_000 });
	expect(application.shows(PLACE)).toBe(true);

	await application.clear(PROMPT);
	await application.type(PROMPT, "Half a sentence");
	await application.press("role:button[Try again]");
	await application.waitFor(FAILURE, { ...STARTED, state: "gone" });
	expect(application.value(PROMPT)).toBe("Half a sentence");
}, 120_000);
