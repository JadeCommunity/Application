import type { DraftImage } from "./images";
import type { NewSessionSettings } from "./starting";
import type { Signal } from "nsh";

import { computed, signal } from "nsh";

/** A session that waits for the person to send its first prompt. */
export type NewSession = {
	/** Its identifier once it starts. */
	identifier: string;

	settings: NewSessionSettings;
	prompt: string;

	/** The prompt that a link brought, which someone else may have written. The person can have changed `prompt` since. */
	linkPrompt?: string;
};

/**
 * An answer to a question of the agent that the person has not sent: the options that they picked, and their text. A
 * question with options can take both.
 */
export type AnswerDraft = {
	options: string[];
	text: string;
};

/** What the person wrote and did not send. */
export type Drafts = {
	/** The draft of a session, which the session keeps while another is open. */
	read: (session: string) => string;

	write: (session: string, text: string) => void;

	/** The images that wait beside the draft of a session, or of a new one by the identifier of its draft. */
	readImages: (session: string) => readonly DraftImage[];

	writeImages: (session: string, images: readonly DraftImage[]) => void;

	/** Whether a session has a draft: a text that says something, or an image. It does not tell of each key. */
	has: (session: string) => boolean;

	/** The draft of an answer, by a name for its question that no other question has. */
	readAnswer: (question: string) => AnswerDraft | undefined;

	writeAnswer: (question: string, answer: AnswerDraft | undefined) => void;

	newSession: Signal<NewSession | undefined>;

	/** Forgets the new session when it has no text and no image. */
	forgetEmpty: () => void;
};

/** Whether a draft says something. Blanks alone do not, and cannot be sent. */
export function isWritten(draft: string): boolean {
	return draft.trim() !== "";
}

const NO_IMAGES: readonly DraftImage[] = [];

export function createDrafts(): Drafts {
	const drafts = signal<ReadonlyMap<string, string>>(new Map());

	const images = signal<ReadonlyMap<string, readonly DraftImage[]>>(new Map());

	const written = computed(
		() =>
			new Set([
				...[...drafts()].flatMap(([session, text]) => (isWritten(text) ? [session] : [])),
				...[...images()].flatMap(([session, waiting]) => (waiting.length > 0 ? [session] : [])),
			]),
		{ equals: (previous, next) => previous.size === next.size && [...next].every((session) => previous.has(session)) },
	);

	const answers = signal<ReadonlyMap<string, AnswerDraft>>(new Map());
	const newSession = signal<NewSession>();

	return {
		read: (session) => drafts().get(session) ?? "",
		write: (session, text) => drafts.update((current) => new Map(current).set(session, text)),
		readImages: (session) => images().get(session) ?? NO_IMAGES,
		writeImages: (session, waiting) => images.update((current) => new Map(current).set(session, waiting)),
		has: (session) => written().has(session),
		readAnswer: (question) => answers().get(question),
		writeAnswer: (question, answer) =>
			answers.update((current) => {
				const next = new Map(current);

				if (answer) next.set(question, answer);

				if (!answer) next.delete(question);

				return next;
			}),
		newSession,
		forgetEmpty: () => {
			const draft = newSession();

			if (draft && !isWritten(draft.prompt) && !written().has(draft.identifier)) newSession.set(undefined);
		},
	};
}
