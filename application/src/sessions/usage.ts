import type { ContextPartKind, Cost, Unknown, Usage } from "jade-client";

import { t } from "nsh/i18n";

import { isOneOf } from "../host/known";
import { formatCost, formatPercentage, formatPreciseCount, formatShare, formatShortCount } from "./format";

/**
 * From this part of its window on, a context is almost full. Agents make room by themselves later than that, and lose
 * details with it. Pi does it at 92 percent of 200,000 tokens, so the person has time to finish or to start a new session.
 */
export const ALMOST_FULL_PART = 0.8;

type KnownKind = Exclude<ContextPartKind, Unknown>;

/** The kinds of parts that have a name and a color here. Any other is `other`. */
const NAMED_KINDS: readonly KnownKind[] = [
	"systemPrompt",
	"systemTools",
	"mcpTools",
	"projectInstructions",
	"skills",
	"messages",
	"toolUses",
];

/** A part of what fills a context, as the card shows it. */
export type ContextPart = {
	/** What tells it from the others while the numbers change. */
	key: string;

	kind: KnownKind;
	name: string;

	/** Its tokens, which set how much of the bar it takes. */
	tokens: number;

	/** Its part of the tokens in use, from 0 to 1. */
	share: number;
};

/** What fills the context, in the order of the agent. There is nothing when the agent does not say it. */
export function contextParts({ parts }: Usage): ContextPart[] {
	const filled = (parts ?? []).filter(({ tokens }) => tokens > 0);
	const total = filled.reduce((sum, { tokens }) => sum + tokens, 0);

	return filled.map(({ kind, name, tokens }, index) => {
		const known = isOneOf(NAMED_KINDS, kind) ? kind : "other";

		return {
			// An agent can have several of the kind `other`.
			key: known === "other" ? `other/${index}` : known,
			kind: known,

			// One of a kind that this version does not know has the name that the agent gives it.
			name: known === "other" && name ? name : t(`context.parts.${known}`),
			tokens,
			share: tokens / total,
		};
	});
}

/** Says that the parts are an estimate, when any of them is. */
export function describeEstimate({ parts }: Usage): string | undefined {
	const estimated = (parts ?? []).filter((part) => part.estimated);

	if (estimated.length === 0) return undefined;

	return t(estimated.length === parts?.length ? "context.card.estimated" : "context.card.partlyEstimated");
}

/** What a screen reader says of a part. */
export function describePart({ name, tokens, share }: ContextPart): string {
	return t("context.part", { name, tokens: formatPreciseCount(tokens), percentage: formatShare(share) });
}

/** How much of its window the context takes, from 0 to 1. Unknown when the agent does not say both numbers. */
export function filledPart({ usedTokens, contextWindow }: Usage): number | undefined {
	// An empty context has a part, and a window of nothing has none.
	return isSaid(usedTokens) && contextWindow ? Math.min(1, usedTokens / contextWindow) : undefined;
}

export function isAlmostFull(usage: Usage): boolean {
	return (filledPart(usage) ?? 0) >= ALMOST_FULL_PART;
}

/** What the agent says about the context and the cost of a session, in short texts. There is none when it says nothing. */
export function describeUsage(usage: Usage): string[] {
	return [...describeContext(usage), ...(usage.cost ? [describeCost(usage.cost)] : [])];
}

export function describeCost(cost: Cost): string {
	return t("context.cost", { cost: formatCost(cost) });
}

/** The numbers of the context in one short text, for beside its title. There is none when the agent says none of them. */
export function summarizeContext(usage: Usage): string | undefined {
	const part = filledPart(usage);
	const used = formatShortCount(usage.usedTokens ?? 0);
	const window = formatShortCount(usage.contextWindow ?? 0);

	if (part !== undefined) return t("context.card.filled", { used, window, percentage: formatPercentage(part) });

	if (isSaid(usage.usedTokens)) return t("context.card.used", { used });

	return usage.contextWindow ? t("context.card.window", { window }) : undefined;
}

/** How full the context is, for a glance at it, or that nobody knows it. */
export function hintContext(usage: Usage): string {
	return filledPart(usage) === undefined ? t("context.unknown") : describeContext(usage)[0];
}

/** Whether the agent said a number, which can be 0. */
function isSaid(count: number | undefined): count is number {
	return count !== undefined;
}

/** What the agent says about the context, in short texts. */
export function describeContext(usage: Usage): string[] {
	const part = filledPart(usage);
	const used = formatShortCount(usage.usedTokens ?? 0);
	const window = formatShortCount(usage.contextWindow ?? 0);

	if (part !== undefined) {
		const percentage = formatPercentage(part);

		return [
			t(isAlmostFull(usage) ? "context.almostFull" : "context.filled", { percentage }),
			t("context.tokens", { used, window }),
		];
	}

	if (isSaid(usage.usedTokens)) return [t("context.used", { used })];

	return usage.contextWindow ? [t("context.window", { window })] : [];
}
