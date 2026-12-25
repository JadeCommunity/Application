import type { FamilyCounts } from "../sessions/family";

import { t } from "nsh/i18n";

import { formatCount } from "../sessions/format";

/**
 * How the sessions under another one stand, in one line, such as "2 waiting for you · 8 working": the two kinds that matter
 * most, because a row of the list has no room for more.
 */
export function summarizeFamily({ waiting, working, finished }: FamilyCounts): string {
	const texts = [
		waiting === 1 ? t("started.summary.oneWaiting") : t("started.summary.waiting", { count: formatCount(waiting) }),
		t("started.summary.working", { count: formatCount(working) }),
		finished === 1 ? t("started.summary.oneFinished") : t("started.summary.finished", { count: formatCount(finished) }),
	];

	const counts = [waiting, working, finished];

	return texts
		.filter((_, kind) => counts[kind] > 0)
		.slice(0, 2)
		.join(" · ");
}
