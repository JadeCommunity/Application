import type { Drafts } from "./drafts";
import type { UnstartedSession } from "./session";
import type { Starting } from "./starting";
import type { Accessor } from "nsh";

import { computed } from "nsh";

import { nameImages } from "./shown-images";

/** The longest title of a draft. Its row shows less, and its tooltip the rest. */
const TITLE_LIMIT = 200;

/** A new session as the list shows it. */
export type DraftRow = UnstartedSession & {
	identifier: string;

	/** Whether it has something to send. The one that the person just began has not. */
	isWritten: boolean;

	/** The person deleted it, and its row takes that back. */
	isDeleted: boolean;
};

/** The first line of a text that says something. */
function firstLine(text: string): string {
	return /\S.*/.exec(text)?.[0].slice(0, TITLE_LIMIT).trimEnd() ?? "";
}

/** The new sessions with the first line of their text as their title. They change only when a row shows something else. */
export function createDraftRows(drafts: Drafts, starting: Starting): Accessor<readonly DraftRow[]> {
	// Apart from the titles, so that a key in one of 200 drafts asks for none of this again.
	const sessions = computed(() =>
		drafts.newSessions().map(({ identifier, settings, projectName, isDeleted }) => ({
			...starting.describe(starting.complete(settings), projectName),
			identifier,
			isDeleted,
		})),
	);

	return computed(
		() =>
			sessions().map((session) => {
				const { identifier } = session;
				const count = drafts.readImages(identifier).length;
				const title = firstLine(drafts.read(identifier)) || (count > 0 ? nameImages(count) : session.title);

				return { ...session, title, isWritten: drafts.has(identifier) };
			}),
		{
			equals: (previous, next) => previous.length === next.length && next.every((row, at) => isSame(row, previous[at])),
		},
	);
}

function isSame(first: DraftRow, second: DraftRow): boolean {
	return (Object.keys(first) as (keyof DraftRow)[]).every((key) => first[key] === second[key]);
}
