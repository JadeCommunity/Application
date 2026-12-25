import type { Cost } from "jade-client";

import { t } from "nsh/i18n";

import { formatCost, formatCount } from "../sessions/format";
import { addCosts } from "../sessions/started";

/** How many sessions come from one, at every level, and what they cost together. */
export type StartedCosts = { count: number; total: readonly Cost[] };

/** A line of what the sessions cost, as text. */
export type CostLine = { name: string; amount: string; isTotal: boolean };

/** An amount for each currency, because nobody can add dollars and credits. */
const formatCosts = (costs: readonly Cost[]) => costs.map(formatCost).join(" + ");

/** What the sessions that come from one cost, and all of it with \`own\`, which that one cost itself. */
export function costLines({ count, total }: StartedCosts, own: Cost | undefined): CostLine[] {
	if (total.length === 0) return [];

	const name = count === 1 ? t("started.oneStarted") : t("started.countStarted", { count: formatCount(count) });

	return [
		{ name, amount: formatCosts(total), isTotal: false },
		{ name: t("started.allOfIt"), amount: formatCosts(addCosts(total, own ? [own] : [])), isTotal: true },
	];
}
