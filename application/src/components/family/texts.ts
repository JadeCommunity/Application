import type { Family } from "../../sessions/family";
import type { Session } from "../../sessions/session";

import { t } from "nsh/i18n";

import { formatCount } from "../../sessions/format";

const COUNTED = [
	{ kind: "waiting", one: "oneWaiting" },
	{ kind: "working", one: "oneWorking" },
	{ kind: "stopped", one: "oneStopped" },
	{ kind: "finished", one: "oneFinished" },
] as const;

/** How many of a family stand how, in one line: the two most urgent kinds, because a row has no room for more. */
export function summarizeFamily(family: Family): string {
	const texts = COUNTED.flatMap(({ kind, one }) => {
		const { length } = family[kind];

		if (length === 0) return [];

		return [length === 1 ? t(`family.summary.${one}`) : t(`family.summary.${kind}`, { count: formatCount(length) })];
	});

	const [first, second] = texts;

	return second === undefined ? (first ?? "") : t("family.summary.joined", { first, second });
}

/** How a session that another one started stands. */
export type Standing = "waiting" | "working" | "stopped" | "finished";

export function standingOfStarted({ state, started }: Session): Standing {
	if (state === "waiting" || state === "working") return state;

	return started?.isStopped === true ? "stopped" : "finished";
}

/** What a screen reader says of the row of a session that another one started. */
export function describeStarted(session: Session): string {
	return t("family.row", {
		title: session.title,
		state: t(`family.state.${standingOfStarted(session)}`),
		doing: session.started?.doing ?? "",
	});
}
