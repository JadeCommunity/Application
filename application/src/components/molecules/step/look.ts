import type { Step } from "../../../sessions/transcript";
import type { Glyph } from "@jade/icons";
import type { HostToolCategory } from "jade-client";

import {
	brainIcon,
	fileInputIcon,
	filePenIcon,
	fileTextIcon,
	fileXIcon,
	globeIcon,
	listChecksIcon,
	searchIcon,
	terminalIcon,
	wrenchIcon,
} from "@jade/icons";
import { t } from "nsh/i18n";

import { shortenPaths } from "../../../sessions/format";

const ICONS: Readonly<Record<HostToolCategory, Glyph>> = {
	read: fileTextIcon,
	edit: filePenIcon,
	delete: fileXIcon,
	move: fileInputIcon,
	search: searchIcon,
	execute: terminalIcon,
	think: listChecksIcon,
	fetch: globeIcon,
	other: wrenchIcon,
};

export function iconOf(step: Step): Glyph {
	if (step.kind === "thinking") return brainIcon;

	return step.kind === "toolCall" ? ICONS[step.call.category] : ICONS.edit;
}

/** What a step did, on one line. The paths in `folder`, which is that of the project, start from there. */
export function titleOf(step: Step, folder: string | undefined): string {
	if (step.kind === "thinking") return t("step.thinking");

	const title = step.kind === "toolCall" ? step.call.title : t("step.change", { path: step.changes.at(0)?.path ?? "" });

	return shortenPaths(title, folder).replaceAll(/\s+/g, " ");
}

/** How a tool call went, when that is worth a word. One that ended well says nothing. */
export function stateOf(step: Step): string | undefined {
	if (step.kind !== "toolCall") return undefined;

	const { status } = step.call;

	return status === "completed" || status === "unknown" ? undefined : t(`step.states.${status}`);
}
