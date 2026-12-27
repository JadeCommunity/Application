import type { LineComment } from "../changes/comments";
import type { DraftImage } from "./images";
import type { Mention } from "./mentions";
import type { SessionSource } from "./source";
import type { NewSessionSettings } from "./starting";
import type { HostDraft, HostMentionDraft } from "jade-client";
import type { Accessor } from "nsh";

import { computed, signal } from "nsh";

/** A session that waits for the person to send its first prompt. */
export type NewSession = {
	/** Its identifier once it starts, which names its text and its images here. */
	identifier: string;

	settings: NewSessionSettings;

	/** The name of its project as it was, to show while the host is away. */
	projectName?: string;

	/** The prompt that a link brought, which someone else may have written. The person can have changed the text since. */
	linkPrompt?: string;

	/** When the person began it, in milliseconds since 1970. */
	begunAt: number;

	/** The person deleted it, and can still take that back. */
	isDeleted: boolean;
};

/** What a new session begins with. */
type Beginning = Pick<NewSession, "settings" | "projectName" | "linkPrompt"> & { text?: string };

/**
 * An answer to a question of the agent that the person has not sent: the options that they picked, and their text. A
 * question with options can take both.
 */
export type AnswerDraft = {
	options: string[];
	text: string;
};

/** A change of a prompt that waits in the queue of a session, which the host does not have yet. */
export type EditDraft = {
	/** The message that the prompt becomes. */
	message: string;

	text: string;

	/** The files that the text can name. */
	mentions: readonly Mention[];

	/** The identifiers of the images that it keeps. */
	images: readonly string[];

	/** What the prompt had when the person began, which tells what they changed also before the host brings the prompt. */
	originalText: string;
	originalImages: readonly string[];
};

/** What the person wrote and did not send. Each change goes to the store, from which the next start brings it (D-0154). */
export type Drafts = {
	/** The text of a session, which the session keeps while another is open. */
	read: (session: string) => string;

	write: (session: string, text: string) => void;

	/** The files that the text can name. One that it does not name any more is among them, so that an undo brings it back. */
	readMentions: (session: string) => readonly Mention[];
	writeMentions: (session: string, mentions: readonly Mention[]) => void;

	/** The images that wait beside that text. */
	readImages: (session: string) => readonly DraftImage[];

	writeImages: (session: string, images: readonly DraftImage[]) => void;

	/** The comments on lines that go with that text. */
	readComments: (session: string) => readonly LineComment[];
	writeComments: (session: string, comments: readonly LineComment[]) => void;

	/** The change of a prompt that the person began. The text and the images above wait meanwhile. */
	readEdit: (session: string) => EditDraft | undefined;
	writeEdit: (session: string, edit: EditDraft | undefined) => void;

	/** Whether a session has a draft: a text that says something, an image, a comment, or a change of a prompt. It does not tell of each key. */
	has: (session: string) => boolean;

	readAnswer: (session: string, question: string) => AnswerDraft | undefined;
	writeAnswer: (session: string, question: string, answer: AnswerDraft | undefined) => void;

	/** Forgets the answers of a session, except those to `questions`, which wait for the person still. */
	keepAnswers: (session: string, questions: readonly string[]) => void;

	/** The new sessions, the one that the person began last first. Those that the person deleted are among them. */
	newSessions: Accessor<readonly NewSession[]>;

	/** The new session with that identifier, unless the person deleted it. */
	findNewSession: (identifier: string | undefined) => NewSession | undefined;

	/** Whether a new session can open: it is there, or it was forgotten because it was empty. */
	canOpen: (identifier: string) => boolean;

	/** Brings back one that was forgotten because it was empty, with its settings. The others stay as they are. */
	reopen: (identifier: string) => void;

	/** Begins a new session, and gives its identifier. */
	begin: (beginning: Beginning) => string;

	changeSettings: (identifier: string, settings: NewSessionSettings, projectName: string | undefined) => void;

	/** Forgets the draft of a session, or a new session, with its images. */
	remove: (identifier: string) => void;

	/** Takes a new session away. `restore` brings it back until `forgetDeleted`. */
	delete: (identifier: string) => void;
	restore: (identifier: string) => void;
	forgetDeleted: () => void;

	/** Forgets the new sessions without a text and without an image, except the open one. */
	forgetEmpty: (open: string | undefined) => void;

	/** Forgets the drafts of the sessions that are gone. */
	forgetGone: (isGone: (session: string) => boolean) => void;
};

/** What the person wrote for one session. */
type Entry = {
	text: string;
	mentions: readonly Mention[];
	images: readonly DraftImage[];
	comments: readonly LineComment[];
	answers: ReadonlyMap<string, AnswerDraft>;
	edit?: EditDraft;

	/** It is there until the session starts. */
	newSession?: NewSession;
};

const EMPTY: Entry = { text: "", mentions: [], images: [], comments: [], answers: new Map() };

/** Whether a text says something. Blanks alone do not, and cannot be sent. */
export function isWritten(text: string): boolean {
	return text.trim() !== "";
}

function hasMessage({ text, images, comments, edit }: Entry): boolean {
	return images.length > 0 || comments.length > 0 || edit !== undefined || isWritten(text);
}

/** The drafts of the source, which start with those that its store `kept`. */
export function createDrafts(
	{ drafts: store, forgetImages }: Pick<SessionSource, "drafts" | "forgetImages">,
	kept: readonly HostDraft[] = [],
): Drafts {
	const entries = signal<ReadonlyMap<string, Entry>>(
		new Map(kept.map((draft) => [draft.identifier, fromStore(draft)] as const)),
	);

	const stored = new Set(kept.map(({ identifier }) => identifier));

	/** The new sessions that are gone. An image can still be on its way to one that was empty, and brings that back. */
	const ended = new Map<string, NewSession | undefined>();

	const written = computed(
		() => new Set([...entries()].flatMap(([session, entry]) => (hasMessage(entry) ? [session] : []))),
		{ equals: (previous, next) => previous.size === next.size && [...next].every((session) => previous.has(session)) },
	);

	const newSessions = computed(
		() =>
			[...entries().values()]
				.flatMap(({ newSession }) => (newSession ? [newSession] : []))
				.toSorted((first, second) => second.begunAt - first.begunAt),
		{ equals: (previous, next) => previous.length === next.length && next.every((each, at) => each === previous[at]) },
	);

	const find = (identifier: string) => entries().get(identifier) ?? EMPTY;

	const findNewSession = (identifier: string | undefined) =>
		newSessions().find((each) => each.identifier === identifier && !each.isDeleted);

	const findEmpty = (identifier: string) => {
		const newSession = ended.get(identifier);

		return newSession?.isDeleted ? undefined : newSession;
	};

	/** Gives the store what a session has now. */
	const save = (identifier: string) => {
		const entry = find(identifier);
		const isKept = entry.newSession ? hasMessage(entry) && !entry.newSession.isDeleted : hasMessage(entry);

		if (isKept || [...entry.answers.values()].some(({ options, text }) => options.length > 0 || isWritten(text))) {
			stored.add(identifier);

			return store.keep(toStore(identifier, entry));
		}

		if (stored.delete(identifier)) store.remove(identifier);
	};

	const change = (identifier: string, changes: Partial<Entry>) => {
		entries.update((current) => new Map(current).set(identifier, { ...find(identifier), ...changes }));
		save(identifier);
	};

	const changeNewSession = (identifier: string, changes: Partial<NewSession>) => {
		const { newSession } = find(identifier);

		if (newSession) change(identifier, { newSession: { ...newSession, ...changes } });
	};

	const removeAll = (identifiers: readonly string[]) => {
		if (identifiers.length === 0) return;

		const files = identifiers.flatMap((identifier) => find(identifier).images.map(({ file }) => file));

		for (const identifier of identifiers) {
			const entry = find(identifier);

			if (entry.newSession) ended.set(identifier, hasMessage(entry) ? undefined : entry.newSession);
		}

		entries.update((current) => new Map([...current].filter(([identifier]) => !identifiers.includes(identifier))));

		for (const identifier of identifiers) save(identifier);

		if (files.length > 0) void forgetImages(files);
	};

	return {
		read: (session) => find(session).text,
		write: (session, text) => change(session, { text }),
		readMentions: (session) => find(session).mentions,
		writeMentions: (session, mentions) => change(session, { mentions }),
		readImages: (session) => find(session).images,
		writeImages: (session, images) => {
			if (!ended.has(session)) return change(session, { images });

			const newSession = ended.get(session);

			if (!newSession) return void forgetImages(images.map(({ file }) => file));

			ended.delete(session);
			change(session, { images, newSession });
		},
		readComments: (session) => find(session).comments,
		writeComments: (session, comments) => change(session, { comments }),
		readEdit: (session) => find(session).edit,
		writeEdit: (session, edit) => change(session, { edit }),
		has: (session) => written().has(session),
		readAnswer: (session, question) => find(session).answers.get(question),
		writeAnswer: (session, question, answer) => {
			const answers = new Map(find(session).answers);

			if (answer) answers.set(question, answer);

			if (!answer) answers.delete(question);

			change(session, { answers });
		},
		keepAnswers: (session, questions) => {
			const { answers } = find(session);
			const waiting = [...answers].filter(([question]) => questions.includes(question));

			if (waiting.length < answers.size) change(session, { answers: new Map(waiting) });
		},
		newSessions,
		findNewSession,
		canOpen: (identifier) => (findNewSession(identifier) ?? findEmpty(identifier)) !== undefined,
		reopen: (identifier) => {
			const newSession = findEmpty(identifier);

			if (!newSession) return;

			// The text of a link is gone, and so is what it warns of.
			ended.delete(identifier);
			change(identifier, { newSession: { ...newSession, linkPrompt: undefined } });
		},
		begin: ({ text = "", ...beginning }) => {
			const identifier = crypto.randomUUID();
			const last = newSessions().at(0)?.begunAt ?? 0;

			// Two can begin in the same millisecond, and a clock can go back.
			const begunAt = Math.max(Date.now(), last + 1);

			change(identifier, { text, newSession: { ...beginning, identifier, begunAt, isDeleted: false } });

			return identifier;
		},
		changeSettings: (identifier, settings, projectName) => changeNewSession(identifier, { settings, projectName }),
		remove: (identifier) => removeAll([identifier]),
		delete: (identifier) => changeNewSession(identifier, { isDeleted: true }),
		restore: (identifier) => changeNewSession(identifier, { isDeleted: false }),
		forgetDeleted: () =>
			removeAll(newSessions().flatMap(({ identifier, isDeleted }) => (isDeleted ? [identifier] : []))),
		forgetEmpty: (open) =>
			removeAll(
				newSessions().flatMap(({ identifier }) =>
					identifier === open || written().has(identifier) ? [] : [identifier],
				),
			),
		forgetGone: (isGone) =>
			removeAll(
				[...entries()].flatMap(([session, { newSession }]) => (newSession || !isGone(session) ? [] : [session])),
			),
	};
}

function fromStore({ identifier, text, mentions, images, comments, answers, edit, newSession }: HostDraft): Entry {
	return {
		text,
		mentions: mentions.map(readMention),
		images,
		comments: comments.map((comment) => ({
			...comment,
			side: comment.side === "old" ? "old" : "new",
			comparison: comment.comparison === "uncommitted" ? "uncommitted" : "mainBranch",
		})),
		edit: edit ? { ...edit, mentions: edit.mentions.map(readMention) } : undefined,
		answers: new Map(answers.map(({ question, ...answer }) => [question, answer])),
		newSession: newSession
			? {
					identifier,
					settings: {
						project: newSession.project ?? undefined,
						agent: newSession.agent ?? undefined,
						model: newSession.model ?? undefined,
						mode: newSession.mode ?? undefined,
					},
					projectName: newSession.projectName ?? undefined,
					linkPrompt: newSession.linkPrompt ?? undefined,
					begunAt: newSession.begunAt,
					isDeleted: false,
				}
			: undefined,
	};
}

function readMention({ kind, ...mention }: HostMentionDraft): Mention {
	return { ...mention, kind: kind === "folder" ? "folder" : "file" };
}

function toStore(
	identifier: string,
	{ text, mentions, images, comments, answers, edit, newSession }: Entry,
): HostDraft {
	return {
		identifier,
		text,
		mentions: [...mentions],
		images: images.map(({ file, mediaType, width, height, name }) => ({ file, mediaType, width, height, name })),
		comments: [...comments],
		answers: [...answers].map(([question, answer]) => ({ question, ...answer })),
		edit: edit && {
			...edit,
			mentions: [...edit.mentions],
			images: [...edit.images],
			originalImages: [...edit.originalImages],
		},
		newSession: newSession && {
			begunAt: newSession.begunAt,
			projectName: newSession.projectName,
			linkPrompt: newSession.linkPrompt,
			...newSession.settings,
		},
	};
}
