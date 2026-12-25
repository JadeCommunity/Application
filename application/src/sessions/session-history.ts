import type { Direction, History } from "../navigation/history";
import type { DraftRow } from "./draft-rows";
import type { Drafts } from "./drafts";
import type { Sessions } from "./state";
import type { Accessor } from "nsh";

import { computed } from "nsh";
import { t } from "nsh/i18n";

import { createHistory } from "../navigation/history";

/** What the main window can show: a session, or a new one that has not started. */
export type SessionPlace = { kind: "session" | "newSession"; identifier: string };

export type SessionHistory = History<SessionPlace> & {
	/** The title of the place that a step leads to, if there is one. */
	title: (direction: Direction) => string | undefined;
};

/** The sessions and the new ones that the main window showed. */
export function createSessionHistory(
	sessions: Pick<Sessions, "find">,
	drafts: Pick<Drafts, "canOpen">,
	draftRows: Accessor<readonly DraftRow[]>,
): SessionHistory {
	const history = createHistory<SessionPlace>({
		exists: ({ kind, identifier }) =>
			kind === "session" ? sessions.find(identifier) !== undefined : drafts.canOpen(identifier),
		isSame: (first, second) => first.kind === second.kind && first.identifier === second.identifier,
	});

	const titleOf = ({ kind, identifier }: SessionPlace) => {
		if (kind === "session") return sessions.find(identifier)?.title;

		return draftRows().find((row) => row.identifier === identifier)?.title ?? t("newSession.title");
	};

	const titleAfter = (direction: Direction) => {
		const place = history.next(direction);

		return place && titleOf(place);
	};
	const titles = { back: computed(() => titleAfter("back")), forward: computed(() => titleAfter("forward")) };

	return { ...history, title: (direction) => titles[direction]() };
}
