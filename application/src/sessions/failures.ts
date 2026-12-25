import type { ConfigurationOptionCategory, RequestFailure } from "jade-client";

import { t } from "nsh/i18n";

import { isOneOf } from "../host/known";
import { formatCount } from "./format";

/** Something that the person asked for and that did not happen, and why. */
export type Failure = {
	action:
		| "start"
		| "send"
		| "stop"
		| "option"
		| "project"
		| "settle"
		| "bringBack"
		| "refresh"
		| "setting"
		| "pickImages"
		| "copyImage"
		| "saveImage";
	reason: RequestFailure;

	/** What the person wanted to change, when the action is `option`. */
	option?: ConfigurationOptionCategory;
};

/** The options with a text of their own. */
const NAMED_OPTIONS = ["model", "thinkingLevel", "mode"] as const;

/** What did not happen, for the person: why, and what to do about it. */
export function explainFailure({ action, reason, option }: Failure): string {
	// The value that shows is the one that the host has, so there is no session to look at.
	if (action === "setting" && reason.reason === "unanswered") return t("failures.settingUnanswered");

	const failure = t(
		action === "option"
			? `failures.options.${isOneOf(NAMED_OPTIONS, option) ? option : "other"}`
			: `failures.${action}`,
	);

	return t("failures.message", { failure, reason: explainReason(reason) });
}

/** Why the host did not do something, and what to do about it. */
export function explainReason(reason: RequestFailure): string {
	switch (reason.reason) {
		case "projectFolderMissing":
		case "folderNotFound":
			return t(`failures.reasons.${reason.reason}`, { folder: reason.folder });
		case "imageTypeNotTaken":
		case "imageTooLarge":
		case "imageInvalid":
			// The images come first in a prompt, so its place there is the one that the person sees.
			return t(`failures.reasons.${reason.reason}`, { number: formatCount(reason.position + 1) });
		case "agentNotReady":
			// The hint is of the plugin of the agent, in its words, with its commands between backquotes.
			return reason.hint?.replaceAll("`", "") ?? t("failures.reasons.agentNotReady");
		case "settingValueInvalid":
			// The host says it in its own words, which are in English.
			return t("failures.reasons.settingValueInvalid", { problem: reason.problem });
		case "other":
			// The host says it in its own words, which are in English.
			return t("failures.reasons.other", { reason: reason.message });
		case "permissionRequestNotFound":
		case "permissionRequestNotPending":
		case "questionNotFound":
		case "questionNotPending":
			return t("failures.reasons.requestClosed");
		case "permissionOptionNotFound":
			return t("failures.reasons.answerInvalid");
		default:
			return t(`failures.reasons.${reason.reason}`);
	}
}
