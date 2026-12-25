import type { Step } from "../../../sessions/transcript";
import type { Glyph } from "@jade/icons";
import type { ToolCall, ToolCallCategory, Unknown } from "jade-client";

import {
	brainIcon,
	codeXmlIcon,
	fileInputIcon,
	filePenIcon,
	fileTextIcon,
	fileXIcon,
	globeIcon,
	layersIcon,
	listChecksIcon,
	searchIcon,
	sendIcon,
	terminalIcon,
	wrenchIcon,
} from "@jade/icons";
import { t } from "nsh/i18n";

import { isOneOf } from "../../../host/known";
import { formatDuration, shortenPaths } from "../../../sessions/format";

/** One word, which describes nothing. */
const TOOL_NAME = /^[\w.:-]+$/;

/** How agents name the tool of an MCP server. */
const MCP_TOOL_NAME = /^mcp__(.+?)__(.+)$/;

type KnownCategory = Exclude<ToolCallCategory, Unknown>;

const ICONS: Readonly<Record<KnownCategory, Glyph>> = {
	read: fileTextIcon,
	edit: filePenIcon,
	delete: fileXIcon,
	move: fileInputIcon,
	search: searchIcon,
	execute: terminalIcon,
	think: listChecksIcon,
	fetch: globeIcon,
	runTools: codeXmlIcon,
	other: wrenchIcon,
};

/** The states of a tool call that are worth a word. One that ended well says nothing. */
const TOLD_STATUSES = ["pending", "running", "failed", "cancelled"] as const;

export function iconOf(step: Step): Glyph {
	if (step.kind === "thinking") return brainIcon;

	if (step.kind === "change") return ICONS.edit;

	// The tools with which an agent starts another session and writes to it.
	if (step.call.category === "other" && step.call.title.startsWith("Start ")) return layersIcon;

	if (step.call.category === "other" && step.call.title.startsWith("Message to ")) return sendIcon;

	return ICONS[categoryOf(step.call)];
}

/**
 * What a step did, on one line. The paths in `folder`, which is that of the project, start from there. `isWritten` says that
 * the agent writes the thought now.
 */
export function titleOf(step: Step, folder: string | undefined, isWritten: boolean): string {
	if (step.kind === "thinking") return isWritten ? t("step.thinking") : nameThought(step.milliseconds);

	const title =
		step.kind === "toolCall" ? nameCall(step.call) : t("step.change", { path: step.changes.at(0)?.path ?? "" });

	return shortenPaths(title, folder).replaceAll(/\s+/g, " ");
}

/**
 * What the line of a step cannot show whole or let the person select: a command, as the agent ran it, and any other title
 * whose end is cut on the line.
 */
export function wholeTitleOf(step: Step, folder: string | undefined, isCut: boolean): string | undefined {
	if (step.kind === "thinking") return undefined;

	if (step.kind === "toolCall" && step.call.category === "execute") return step.call.title;

	return isCut ? titleOf(step, folder, false) : undefined;
}

/** A thought with the time that it took, or without it when the host does not know that. */
function nameThought(milliseconds: number | undefined): string {
	if (milliseconds === undefined) return t("step.thought");

	return t("step.thoughtFor", { duration: formatDuration(milliseconds) });
}

/** What a tool call does. One that only a newer host knows is as good as any other. */
function categoryOf({ category }: ToolCall): KnownCategory {
	return Object.hasOwn(ICONS, category) ? (category as KnownCategory) : "other";
}

/** What an agent did with a tool. One that it does not describe has the name of the tool alone, such as `web_search`. */
function nameCall(call: ToolCall): string {
	const { title } = call;
	const category = categoryOf(call);

	// A script has the name of its tool until the agent wrote all of it.
	const isUndescribed = category === "other" || category === "runTools";

	if (!isUndescribed || !TOOL_NAME.test(title)) return title;

	const [, server, tool] = MCP_TOOL_NAME.exec(title) ?? [];

	return server && tool ? t("step.serverTool", { tool, server }) : t("step.tool", { tool: title });
}

/** How a tool call went, when that is worth a word. */
export function stateOf(step: Step): string | undefined {
	if (step.kind !== "toolCall") return undefined;

	const { status } = step.call;

	return isOneOf(TOLD_STATUSES, status) ? t(`step.states.${status}`) : undefined;
}
