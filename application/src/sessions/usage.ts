import type { HostCost, HostUsage } from "jade-client";

import { t } from "nsh/i18n";

import { formatCost, formatPercentage, formatShortCount } from "./format";

/**
 * From this part of its window on, a context is almost full. Agents make room by themselves later than that, and lose
 * details with it. Pi does it at 92 percent of 200,000 tokens, so the person has time to finish or to start a new session.
 */
export const ALMOST_FULL_PART = 0.8;

/** How much of its window the context takes, from 0 to 1. Unknown when the agent does not say both numbers. */
export function filledPart({ usedTokens, contextWindow }: HostUsage): number | undefined {
	// An empty context has a part, and a window of nothing has none.
	return isSaid(usedTokens) && contextWindow ? Math.min(1, usedTokens / contextWindow) : undefined;
}

export function isAlmostFull(usage: HostUsage): boolean {
	return (filledPart(usage) ?? 0) >= ALMOST_FULL_PART;
}

/** What the agent says about the context and the cost of a session, in short texts. There is none when it says nothing. */
export function describeUsage(usage: HostUsage): string[] {
	return [...describeContext(usage), ...(usage.cost ? [describeCost(usage.cost)] : [])];
}

export function describeCost(cost: HostCost): string {
	return t("context.cost", { cost: formatCost(cost) });
}

/** The numbers of the context in one short text, for beside its title. There is none when the agent says none of them. */
export function summarizeContext(usage: HostUsage): string | undefined {
	const part = filledPart(usage);
	const used = formatShortCount(usage.usedTokens ?? 0);
	const window = formatShortCount(usage.contextWindow ?? 0);

	if (part !== undefined) return t("context.card.filled", { used, window, percentage: formatPercentage(part) });

	if (isSaid(usage.usedTokens)) return t("context.card.used", { used });

	return usage.contextWindow ? t("context.card.window", { window }) : undefined;
}

/** Whether the agent said a number, which can be 0. */
function isSaid(count: number | null | undefined): count is number {
	return count !== undefined && count !== null;
}

/** What the agent says about the context, in short texts. */
export function describeContext(usage: HostUsage): string[] {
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
