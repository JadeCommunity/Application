import type { PermissionContent, PermissionRequest, Question, Unknown } from "jade-client";

import { DiffView } from "nsh/base";
import { t } from "nsh/i18n";

import { hasHidden, showHidden, showHiddenInLines } from "../../../hidden-characters";
import { isOneOf } from "../../../host/known";
import { formatCount } from "../../../sessions/format";

/** What this version can show of what a request allows. */
export type KnownPart = Exclude<PermissionContent, { type: Unknown }>;

type ProposedChange = Extract<KnownPart, { type: "change" }>;

const KNOWN_TYPES = ["change", "plan", "arguments"] as const;
const KNOWN_SCOPES = ["onePlace", "everyPlace", "wholeFile"] as const;

export function isKnown(part: PermissionContent): part is KnownPart {
	return isOneOf(KNOWN_TYPES, part.type);
}

/** Why a request does not show all that it allows, in whole sentences. The person has to know before they allow it. */
export function describeGaps(request: PermissionRequest): string[] {
	const { title, detail, content = [], options } = request;
	const known = content.filter(isKnown);
	const texts = [title, detail ?? "", ...options.map(({ name }) => name), ...known.flatMap(textsOf)];

	return [
		...describeCut([request, ...options, ...known]),
		...(known.length < content.length ? [t("request.content.unknown")] : []),
		...(texts.some(hasHidden) ? [t("request.content.hidden")] : []),
	];
}

/** The same for a question, whose texts the host shortens too. */
export function describeQuestionGaps(question: Question): string[] {
	return describeCut([question, ...(question.input.type === "choice" ? question.input.options : [])]);
}

/** Says how much is missing in all of the parts together. */
function describeCut(parts: readonly { charactersLeftOut?: number }[]): string[] {
	const leftOut = parts.reduce((sum, { charactersLeftOut }) => sum + (charactersLeftOut ?? 0), 0);

	return leftOut > 0 ? [t("request.content.cut", { characters: formatCount(leftOut) })] : [];
}

function textsOf(part: KnownPart): string[] {
	return part.type === "change" ? [part.path, part.oldText ?? "", part.newText] : [part.text];
}

/** A definition of a link in Markdown, such as `[name]: address`, which shows nowhere and can hold any words. */
const DEFINITION = /^([ >]*)(?=\[[^\]\n]+\]:)/gm;

/** A plan in Markdown with all that its author wrote. The view of it shows HTML as it is written. */
export function showPlan(text: string): string {
	return showHidden(text).replaceAll(DEFINITION, "$1\\");
}

/** A change with a mark for each character that nobody would see. Its lines keep their numbers. */
export function showChange(change: ProposedChange): ProposedChange {
	return {
		...change,
		path: showHidden(change.path),
		oldText: change.oldText === undefined ? undefined : showHiddenInLines(change.oldText),
		newText: showHiddenInLines(change.newText),
	};
}

/** What the lines of a change do not say: where in the file they go, and what is there now. */
export function describeScope({ scope, oldText }: ProposedChange): string | undefined {
	const isSeen = oldText !== undefined;

	if (!isOneOf(KNOWN_SCOPES, scope)) return t("request.content.unknownScope");

	if (scope === "wholeFile") return t(isSeen ? "request.content.wholeFile" : "request.content.wholeFileUnseen");

	if (!isSeen) return t("request.content.unseen");

	return scope === "everyPlace" ? t("request.content.everyPlace") : undefined;
}

/** What a part of a request is, for a screen reader. */
export function describePart(part: KnownPart): string {
	if (part.type === "change") return describeChange(part);

	return t(`request.content.${part.type}`);
}

/** What a request holds, for a screen reader as it comes. */
export function describeRequest(request: PermissionRequest): string {
	const arrived = t("request.permissionArrived", { title: showHidden(request.title) });
	const parts = (request.content ?? []).flatMap((part) => (isKnown(part) ? describePart(part) : []));

	return [[arrived, ...parts].join(". "), ...describeGaps(request)].join(". ");
}

/** What the agent asks, for a screen reader as it comes. */
export function describeQuestion(question: Question): string {
	return [t("request.questionArrived", { title: question.title }), ...describeQuestionGaps(question)].join(". ");
}

function describeChange({ path: written, oldText, newText }: ProposedChange): string {
	const path = showHidden(written);
	const { added, deleted } = DiffView.stats(oldText ?? "", newText);

	// The agent did not say what these lines replace, so nobody may hear that none goes away.
	if (oldText === undefined) return t("request.content.text", { path, lines: formatCount(added) });

	return t("request.content.change", { path, added: formatCount(added), removed: formatCount(deleted) });
}
