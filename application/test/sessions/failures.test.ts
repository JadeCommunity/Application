import type { Failure } from "../../src/sessions/failures";
import type { RequestFailure, Unknown } from "jade-client";

import { setLocale } from "nsh/i18n";
import { expect, test } from "nsh/test";

import { explainFailure } from "../../src/sessions/failures";

const FOLDER = "/work/application";

const request = { session: "s-1", request: "r-1" };
const question = { session: "s-1", question: "q-1" };
const option = { session: "s-1", option: "model" };
const setting = { plugin: "pi", key: "turns" };
const image = { position: 0, mediaType: "image/png" } as const;

const REASONS: Record<RequestFailure["reason"], RequestFailure> = {
	hostAway: { reason: "hostAway" },
	unanswered: { reason: "unanswered" },
	hostStopping: { reason: "hostStopping" },
	sessionNotFound: { reason: "sessionNotFound", session: "s-1" },
	sessionNotOpen: { reason: "sessionNotOpen", session: "s-1" },
	turnRunning: { reason: "turnRunning", session: "s-1" },
	projectNotFound: { reason: "projectNotFound", project: "p-1" },
	projectFolderMissing: { reason: "projectFolderMissing", project: "p-1", folder: FOLDER },
	folderNotFound: { reason: "folderNotFound", folder: FOLDER },
	markNameInvalid: { reason: "markNameInvalid" },
	nameEmpty: { reason: "nameEmpty" },
	agentNotFound: { reason: "agentNotFound", agent: "pi" },
	agentNotReady: { reason: "agentNotReady", agent: "pi", state: "missing" },
	modelNotOffered: { reason: "modelNotOffered", agent: "pi", model: "huge" },
	modeNotOffered: { reason: "modeNotOffered", agent: "pi", mode: "plan" },
	configurationOptionNotFound: { reason: "configurationOptionNotFound", ...option },
	configurationOptionValueInvalid: { reason: "configurationOptionValueInvalid", ...option },
	effortNotSet: { reason: "effortNotSet", session: "s-1", model: "large", effort: "high" },
	permissionRequestNotFound: { reason: "permissionRequestNotFound", ...request },
	permissionRequestNotPending: { reason: "permissionRequestNotPending", ...request, status: "answered" },
	permissionOptionNotFound: { reason: "permissionOptionNotFound", ...request, option: "allow" },
	questionNotFound: { reason: "questionNotFound", ...question },
	questionNotPending: { reason: "questionNotPending", ...question, status: "cancelled" },
	answerInvalid: { reason: "answerInvalid", ...question },
	pluginNotFound: { reason: "pluginNotFound", plugin: "pi" },
	settingNotFound: { reason: "settingNotFound", ...setting },
	settingSetInFile: { reason: "settingSetInFile", ...setting },
	sessionsWorking: { reason: "sessionsWorking", sessions: { working: 1, waitingForPerson: 0, starting: 0 } },
	settingValueInvalid: { reason: "settingValueInvalid", ...setting, problem: "30 is above the maximum 20" },
	imagesNotTaken: { reason: "imagesNotTaken", agent: "pi" },
	worktreeNotPossible: { reason: "worktreeNotPossible", folder: "", problem: "noProject" },
	mentionOutside: { reason: "mentionOutside", path: "../secret" },
	mentionInvalid: { reason: "mentionInvalid", path: "main.rs" },
	imageTypeNotTaken: { reason: "imageTypeNotTaken", ...image, mediaTypes: ["image/jpeg"] },
	imageTooLarge: { reason: "imageTooLarge", position: 1, length: 12, maximum: 10 },
	imageInvalid: { reason: "imageInvalid", position: 2 },
	promptTooLarge: { reason: "promptTooLarge", length: 12, maximum: 10 },
	imageNotFound: { reason: "imageNotFound" },
	messageTooLong: { reason: "messageTooLong" },
	queueFull: { reason: "queueFull", session: "s-1", maximum: 20 },
	queuedPromptNotFound: { reason: "queuedPromptNotFound", session: "s-1", message: "m-1" },
	viewNotFound: { reason: "viewNotFound", plugin: "git" },
	viewFailed: { reason: "viewFailed", plugin: "git", problem: "git ended with 128" },
	other: { reason: "other", message: "the disk is full" },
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
	"turnOff",
	"turnOn",
	"changeQueued",
	"removeQueued",
	"moveQueued",
	"sendQueued",
	"continueQueue",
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

	expect(explainFailure({ action: "send", reason: REASONS.imageTooLarge })).toContain("Image 2 ");
});

test("names what could not change in a session", () => {
	setLocale("en");

	const texts = (["model", "thinkingLevel", "mode", "other", "speed" as Unknown] as const).map((option) =>
		explainFailure({ action: "option", option, reason: REASONS.hostAway }),
	);

	// An option that only a newer host has is one of the others.
	expect(new Set(texts).size).toBe(4);
	expect(texts[4]).toBe(texts[3]);
	expect(texts[1]).toMatch(/^Jade could not change the effort of the session\. /);
});

test("gives the hint of the agent when it has one", () => {
	setLocale("en");

	const reason: RequestFailure = {
		reason: "agentNotReady",
		agent: "claude-code",
		state: "signInRequired",
		hint: "Run `claude auth login`.",
	};

	expect(explainFailure({ action: "start", reason })).toBe("Jade could not start the session. Run claude auth login.");
});
