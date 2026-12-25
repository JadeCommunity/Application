import type { PermissionContent, PermissionRequest, Unknown } from "jade-client";

import { DiffView } from "nsh/base";
import { t } from "nsh/i18n";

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
export function describeGaps({ content = [] }: PermissionRequest): string[] {
	const known = content.filter(isKnown);
	const leftOut = known.reduce((sum, { charactersLeftOut }) => sum + (charactersLeftOut ?? 0), 0);

	return [
		...(leftOut > 0 ? [t("request.content.cut", { characters: formatCount(leftOut) })] : []),
		...(known.length < content.length ? [t("request.content.unknown")] : []),
	];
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
	const arrived = t("request.permissionArrived", { title: request.title });
	const parts = (request.content ?? []).flatMap((part) => (isKnown(part) ? describePart(part) : []));

	return [[arrived, ...parts].join(". "), ...describeGaps(request)].join(". ");
}

function describeChange({ path, oldText, newText }: ProposedChange): string {
	const { added, deleted } = DiffView.stats(oldText ?? "", newText);

	// The agent did not say what these lines replace, so nobody may hear that none goes away.
	if (oldText === undefined) return t("request.content.text", { path, lines: formatCount(added) });

	return t("request.content.change", { path, added: formatCount(added), removed: formatCount(deleted) });
}
