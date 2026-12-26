import type { CommandPart } from "../../../sessions/command-parts";
import type { Step } from "../../../sessions/transcript";
import type { Glyph } from "@jade/icons";
import type { ToolCall, ToolCallCategory, ToolCallCommand, Unknown } from "jade-client";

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
	terminalIcon,
	wrenchIcon,
} from "@jade/icons";
import { t } from "nsh/i18n";

import { showHidden } from "../../../hidden-characters";
import { readCommandParts } from "../../../sessions/command-parts";
import { formatCount, formatDuration, shortenPaths } from "../../../sessions/format";
import { isScript, statusOf } from "../../../sessions/step-rows";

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

/** How much of a command its line and its tooltip can show, in characters. */
const LINE_CHARACTERS = 500;

/** As long as the host lets a title be. It does not shorten what an agent says about a command, which the open step has whole. */
const WORDS_CHARACTERS = 4096;

/** What the line of a step says. */
export type Description = {
	/** What it did, in the words of the agent or of the interface. */
	words?: string;

	/** A command that the agent said nothing about, which stands there as code. */
	command?: string;

	/** The path of the one file that it is about. */
	file?: string;

	/** What a command with words runs. */
	parts: readonly CommandPart[];
};

export function iconOf(step: Step): Glyph {
	if (step.kind === "thinking") return brainIcon;

	if (step.kind === "toolCall" && step.call.startedSession !== undefined) return layersIcon;

	return step.kind === "change" ? ICONS.edit : ICONS[categoryOf(step.call)];
}

/**
 * What a step did, on one line. The paths in `folder`, which is that of the project, start from there. `isWritten` says that
 * the agent writes the thought now.
 */
export function describeStep(step: Step, folder: string | undefined, isWritten: boolean): Description {
	const command = step.kind === "toolCall" ? step.call.command : undefined;

	if (command)
		return command.description
			? { words: toLine(command.description), parts: partsOf(command) }
			: { command: shortenCommand(command.text, folder), parts: [] };

	const file = fileOf(step);
	const verb = file && verbOf(step);

	if (file && verb) return { words: verb, file: shortenPaths(file, folder), parts: [] };

	return { words: isScript(step) ? t(`step.script.${tenseOf(step)}`) : titleOf(step, folder, isWritten), parts: [] };
}

/** All that the line of a step says, in one text. */
export function nameStep({ words, command, file, parts }: Description): string {
	const name = [words, command, file && nameFile(file)].filter(Boolean).join(" ");

	return parts.length > 0 ? `${name}: ${parts.map((part) => part.name).join(", ")}` : name;
}

/** The end of a path, with its folder, because half of the files of a project have a name such as `index`. */
export function nameFile(path: string): string {
	return path.split("/").slice(-2).join("/");
}

/** What the line of a step does not show whole: the rest of a text that is cut, or the folders of a file. */
export function hiddenTextOf({ words, command, file }: Description, isCut: boolean): string | undefined {
	if (file !== undefined) return isCut || nameFile(file) !== file ? file : undefined;

	return isCut ? (command ?? words) : undefined;
}

/**
 * The title to show over what a step holds, because its line does not have it whole or lets nobody select it. A session of
 * before has a command in its title alone.
 */
export function wholeTitleOf(step: Step, description: Description, isCut: boolean): string | undefined {
	if (step.kind === "toolCall" && step.call.category === "execute" && !step.call.command) return step.call.title;

	return step.kind === "thinking" ? undefined : hiddenTextOf(description, isCut);
}

/** How a step ended, when that is worth a word, or that it waits for the person. */
export function stateOf(step: Step, waitsForPerson: boolean): string | undefined {
	const status = statusOf(step);

	if (status === "failed" || status === "cancelled") return t(`step.states.${status}`);

	return status === "pending" && waitsForPerson ? t("step.states.asks") : undefined;
}

export function countSteps(count: number): string {
	return count === 1 ? t("step.count.one") : t("step.count.several", { count: formatCount(count) });
}

function titleOf(step: Step, folder: string | undefined, isWritten: boolean): string {
	if (step.kind === "thinking") return isWritten ? t("step.thinking") : nameThought(step.milliseconds);

	const title =
		step.kind === "toolCall" ? nameCall(step.call) : t("step.change", { path: step.changes.at(0)?.path ?? "" });

	return toLine(shortenPaths(title, folder));
}

/** A thought with the time that it took, or without it when the host does not know that. */
export function nameThought(milliseconds: number | undefined): string {
	if (milliseconds === undefined) return t("step.thought");

	return t("step.thoughtFor", { duration: formatDuration(milliseconds) });
}

/** What a tool call does. One that only a newer host knows is as good as any other. */
export function categoryOf({ category }: ToolCall): KnownCategory {
	return Object.hasOwn(ICONS, category) ? (category as KnownCategory) : "other";
}

/** What an agent did with a tool. One that it does not describe has the name of the tool alone, such as `web_search`. */
function nameCall(call: ToolCall): string {
	const { title } = call;

	if (categoryOf(call) !== "other" || !TOOL_NAME.test(title)) return title;

	const [, server, tool] = MCP_TOOL_NAME.exec(title) ?? [];

	return server && tool ? t("step.serverTool", { tool, server }) : t("step.tool", { tool: title });
}

/** The one file that a step is about, when its title is about that and nothing else. */
function fileOf(step: Step): string | undefined {
	if (step.kind === "thinking") return undefined;

	if (step.kind === "change") return step.changes.at(0)?.path;

	const { locations, title } = step.call;

	return locations.length === 1 && title.includes(locations[0]) ? locations[0] : undefined;
}

/** What did not end well has the plain verb, because its state says the rest. */
function tenseOf(step: Step): "done" | "now" | "plain" {
	const status = statusOf(step) ?? "completed";

	if (status === "completed") return "done";

	return status === "running" ? "now" : "plain";
}

/** What a step does with its file. The name of the file follows it. */
function verbOf(step: Step): string | undefined {
	const category = step.kind === "toolCall" ? step.call.category : "edit";
	const tense = tenseOf(step);

	if (category === "read" || category === "delete") return t(`step.${category}.${tense}`);

	if (category !== "edit") return undefined;

	// A file that is there whole, without what it held before, was written.
	const isNew =
		step.kind !== "thinking" && step.changes.length > 0 && step.changes.every(({ oldText }) => oldText === undefined);

	return isNew ? t("step.write") : t(`step.edit.${tense}`);
}

const readParts = new WeakMap<ToolCallCommand, readonly CommandPart[]>();

/** The parts of a command, which are read once. One that the host cut cannot be read for sure. */
export function partsOf(command: ToolCallCommand): readonly CommandPart[] {
	const parts = readParts.get(command) ?? (command.charactersLeftOut ? [] : readCommandParts(command.text));
	readParts.set(command, parts);

	return parts;
}

/** A command on one line, from the folder of the project on. Agents begin many of them by going there. */
function shortenCommand(command: string, folder: string | undefined): string {
	const line = toLine(command.slice(0, LINE_CHARACTERS));
	const start = [`cd ${folder} && `, `cd "${folder}" && `].find((text) => line.startsWith(text));

	return shortenPaths(line.slice(start?.length ?? 0), folder);
}

/** A text on one line, with marks for what nobody would see of it, as in the card that asks for a permission. */
function toLine(text: string): string {
	return showHidden(text.slice(0, WORDS_CHARACTERS)).trim().replaceAll(/\s+/g, " ");
}
