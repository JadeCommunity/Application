import type { CommentWords } from "../changes/comment-message";

import { t } from "nsh/i18n";

import { formatCount } from "../sessions/format";

/** The lines that a comment is about, by their numbers. */
export function describeCommentLines({ side, start, end }: Pick<CommentWords, "side" | "start" | "end">): string {
	const key = start === end ? "one" : "several";

	return t(side === "old" ? `comments.place.old${key === "one" ? "One" : "Several"}` : `comments.place.${key}`, {
		start: formatCount(start),
		end: formatCount(end),
	});
}

/** How many comments something has, in words. */
export function countComments(count: number, key: "inFile" | "waiting"): string {
	return t(`comments.${key}.${count === 1 ? "one" : "other"}`, { count: formatCount(count) });
}
