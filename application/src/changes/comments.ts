import type { Drafts } from "../sessions/drafts";
import type { CommentWords, SentComment } from "./comment-message";
import type { CommentPlace } from "./comment-place";
import type { PatchSides } from "./patch";
import type { Accessor } from "nsh";

import { batch, computed, signal } from "nsh";

import { quoteLines } from "./comment-place";

/** A comment on lines of a change, which waits for the next message of its session (D-0175). */
export type LineComment = CommentWords & {
	identifier: string;

	/** The absolute path of the file. */
	file: string;
};

/** What the person writes now. `before` is the comment as it was, when it is not a new one. */
type Writing = { comment: LineComment; before?: LineComment };

/** The comments of the sessions that no message has yet. They are a part of the drafts, which keep them (D-0154). */
export type LineComments = {
	/** Those that go with the next message of a session, in the order that they began. */
	of: (session: string) => readonly LineComment[];

	/** The same, with a new one that says nothing yet. */
	shown: (session: string) => readonly LineComment[];

	/** The one that the person writes now, and whether the field began with a comment that was there. */
	writing: (session: string) => { identifier: string; isNew: boolean } | undefined;

	/** Begins a comment. One that the person writes already stays as it is, and one without a word goes. */
	begin: (session: string, comment: Omit<LineComment, "identifier" | "text" | "isOutdated">) => void;

	/** Gives the comment that the person writes other lines, and keeps its words. */
	moveTo: (session: string, lines: Pick<LineComment, "start" | "end" | "lines">) => void;

	/** Goes on with one that is there. */
	change: (session: string, identifier: string) => void;

	/** Each key goes to the draft, so nothing is lost with the window. */
	write: (session: string, text: string) => void;

	/** Leaves the field. A comment without a word is none. */
	finish: (session: string) => void;

	/** Leaves the field and takes back what the person changed since it opened. */
	cancel: (session: string) => void;

	/** Whether `cancel` would lose something. */
	hasChanged: (session: string) => boolean;

	remove: (session: string, identifier: string) => void;
	removeAll: (session: string) => void;

	/** Takes over where the lines of a comment are now, after the change of its file was read. */
	follow: (session: string, identifier: string, place: CommentPlace, sides: PatchSides) => void;

	/** The comment that the person wants to see in its change, until the panel shows it. */
	pointed: Accessor<{ session: string; identifier: string } | undefined>;
	point: (session: string, identifier: string) => void;
	endPoint: () => void;
};

const saysSomething = ({ text }: LineComment) => text.trim() !== "";

export function createLineComments(drafts: Pick<Drafts, "readComments" | "writeComments">): LineComments {
	const writings = signal<ReadonlyMap<string, Writing>>(new Map());
	const pointed = signal<{ session: string; identifier: string }>();

	const of = (session: string) => drafts.readComments(session);

	const setWriting = (session: string, writing: Writing | undefined) =>
		writings.update((current) => {
			const others = [...current].filter(([other]) => other !== session);

			return new Map(writing ? [...others, [session, writing]] : others);
		});

	/** What the person writes, unless a message took it along meanwhile. */
	const current = (session: string) => {
		const writing = writings().get(session);

		if (!writing) return undefined;

		const kept = of(session).find(({ identifier }) => identifier === writing.comment.identifier);

		if (kept) return { ...writing, comment: kept };

		return saysSomething(writing.comment) ? undefined : writing;
	};

	/** Puts a comment in the place of the one with its identifier, or at the end. One without a word goes. */
	const put = (session: string, comment: LineComment) => {
		const all = of(session);
		const place = all.findIndex(({ identifier }) => identifier === comment.identifier);

		if (!saysSomething(comment)) {
			if (place !== -1) drafts.writeComments(session, all.toSpliced(place, 1));

			return;
		}

		drafts.writeComments(session, place === -1 ? [...all, comment] : all.with(place, comment));
	};

	const finish = (session: string) => setWriting(session, undefined);

	return {
		of,
		shown: (session) => {
			const comment = current(session)?.comment;
			const all = of(session);

			return comment && !all.some(({ identifier }) => identifier === comment.identifier) ? [...all, comment] : all;
		},
		writing: (session) => {
			const writing = current(session);

			return writing && { identifier: writing.comment.identifier, isNew: writing.before === undefined };
		},
		begin: (session, comment) =>
			setWriting(session, { comment: { ...comment, identifier: crypto.randomUUID(), text: "", isOutdated: false } }),
		moveTo: (session, lines) => {
			const writing = current(session);

			if (!writing) return;

			const comment = { ...writing.comment, ...lines };

			batch(() => {
				setWriting(session, { ...writing, comment });
				put(session, comment);
			});
		},
		change: (session, identifier) => {
			const comment = of(session).find((candidate) => candidate.identifier === identifier);

			if (comment) setWriting(session, { comment, before: comment });
		},
		write: (session, text) => {
			const writing = current(session);

			if (!writing) return;

			const comment = { ...writing.comment, text };

			batch(() => {
				setWriting(session, { ...writing, comment });
				put(session, comment);
			});
		},
		finish,
		cancel: (session) => {
			const writing = current(session);

			if (!writing) return;

			const { comment, before } = writing;

			batch(() => {
				finish(session);
				put(session, { ...comment, text: before?.text ?? "" });
			});
		},
		hasChanged: (session) => {
			const writing = current(session);

			return writing !== undefined && writing.comment.text.trim() !== (writing.before?.text.trim() ?? "");
		},
		remove: (session, identifier) => {
			batch(() => {
				if (current(session)?.comment.identifier === identifier) finish(session);

				drafts.writeComments(
					session,
					of(session).filter((comment) => comment.identifier !== identifier),
				);
			});
		},
		removeAll: (session) => {
			batch(() => {
				finish(session);
				drafts.writeComments(session, []);
			});
		},
		follow: (session, identifier, place, sides) => {
			const comment = of(session).find((candidate) => candidate.identifier === identifier);

			if (!comment || place.kind === "hidden") return;

			// The lines stay as they were when the person wrote, and only their numbers follow.
			const found = place.kind === "shown" ? quoteLines(sides, place.range) : undefined;
			const next = {
				...comment,
				start: found?.start ?? comment.start,
				end: found?.end ?? comment.end,
				isOutdated: place.kind === "gone",
			};

			if (next.start !== comment.start || next.end !== comment.end || next.isOutdated !== comment.isOutdated)
				put(session, next);
		},
		pointed: computed(() => pointed()),
		point: (session, identifier) => pointed.set({ session, identifier }),
		endPoint: () => pointed.set(undefined),
	};
}

/** The path of a file from the folder of its session, or all of it for a file that is outside of that. */
export function pathWithin(folder: string | undefined, file: string): string {
	return folder !== undefined && file.startsWith(`${folder}/`) ? file.slice(folder.length + 1) : file;
}

/** The comments as their message has them. */
export function toSent(comments: readonly LineComment[], folder: string | undefined): SentComment[] {
	return comments.map(({ identifier: _, file, ...words }) => ({
		...words,
		text: words.text.trim(),
		path: pathWithin(folder, file),
	}));
}

/** The comments of a message that did not go, as they wait for the next one. */
export function fromSent(comments: readonly SentComment[], folder: string | undefined): LineComment[] {
	return comments.map(({ path, ...words }) => ({
		...words,
		identifier: crypto.randomUUID(),
		file: path.startsWith("/") || folder === undefined ? path : `${folder}/${path}`,
	}));
}
