import type { Failure } from "../../src/sessions/failures";
import type { RequestFailure } from "jade-client";

import { setLocale } from "nsh/i18n";
import { expect, test } from "nsh/test";

import { explainFailure } from "../../src/sessions/failures";

const FOLDER = "/work/application";

const REASONS: Record<RequestFailure["kind"], RequestFailure> = {
	hostAway: { kind: "hostAway" },
	unanswered: { kind: "unanswered" },
	hostStopping: { kind: "hostStopping" },
	sessionNotFound: { kind: "sessionNotFound" },
	sessionNotOpen: { kind: "sessionNotOpen" },
	turnRunning: { kind: "turnRunning" },
	projectNotFound: { kind: "projectNotFound" },
	projectFolderMissing: { kind: "projectFolderMissing", folder: FOLDER },
	folderNotFound: { kind: "folderNotFound", folder: FOLDER },
	nameEmpty: { kind: "nameEmpty" },
	agentNotFound: { kind: "agentNotFound" },
	agentNotReady: { kind: "agentNotReady", state: "missing" },
	modelNotOffered: { kind: "modelNotOffered" },
	modeNotOffered: { kind: "modeNotOffered" },
	optionNotFound: { kind: "optionNotFound" },
	optionValueInvalid: { kind: "optionValueInvalid" },
	askNotFound: { kind: "askNotFound" },
	askNotPending: { kind: "askNotPending", status: "answered" },
	answerInvalid: { kind: "answerInvalid" },
	pluginNotFound: { kind: "pluginNotFound" },
	settingNotFound: { kind: "settingNotFound" },
	settingSetInFile: { kind: "settingSetInFile" },
	settingValueInvalid: { kind: "settingValueInvalid", problem: "30 is above the maximum 20" },
	imagesNotTaken: { kind: "imagesNotTaken" },
	imageTypeNotTaken: { kind: "imageTypeNotTaken", position: 0 },
	imageTooLarge: { kind: "imageTooLarge", position: 1 },
	imageInvalid: { kind: "imageInvalid", position: 2 },
	promptTooLarge: { kind: "promptTooLarge" },
	imageNotFound: { kind: "imageNotFound" },
	messageTooLong: { kind: "messageTooLong" },
	other: { kind: "other", reason: "the disk is full" },
};

const ACTIONS: Failure["action"][] = [
	"start",
	"send",
	"stop",
	"option",
	"project",
	"settle",
	"bringBack",
	"refresh",
	"setting",
];

for (const locale of ["en", "pt"] as const)
	test(`says what did not happen and why, for every reason of a host, in ${locale}`, () => {
		setLocale(locale);

		const texts = Object.values(REASONS).map((reason) => explainFailure({ action: "send", reason }));

		// What a text lacks shows as its key.
		for (const text of texts) expect(text).not.toMatch(/failures\.|%\{/);

		expect(ACTIONS.map((action) => explainFailure({ action, reason: REASONS.hostAway })).join()).not.toMatch(
			/failures\./,
		);
		expect(texts.filter((text) => text.includes(FOLDER))).toHaveLength(2);
		expect(texts.at(-1)).toContain("the disk is full");
	});

test("names an image by its place among the images that the person sees", () => {
	setLocale("en");

	expect(explainFailure({ action: "send", reason: { kind: "imageTooLarge", position: 1 } })).toContain("Image 2 ");
});

test("names what could not change in a session", () => {
	setLocale("en");

	const texts = (["model", "effort", "mode", "other"] as const).map((option) =>
		explainFailure({ action: "option", option, reason: REASONS.hostAway }),
	);

	expect(new Set(texts).size).toBe(4);
	expect(texts[1]).toMatch(/^Jade could not change the effort of the session\. /);
});

test("gives the hint of the agent when it has one", () => {
	setLocale("en");

	const reason: RequestFailure = { kind: "agentNotReady", state: "signInRequired", hint: "Run `claude auth login`." };
	expect(explainFailure({ action: "start", reason })).toBe("Jade could not start the session. Run claude auth login.");
});
