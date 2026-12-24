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

/** What the person wrote and did not send. */
export type Drafts = {
	/** The draft of a session, which the session keeps while another is open. */
	read: (session: string) => string;

	write: (session: string, text: string) => void;

	/** Whether the draft of a session says something. It tells of a change of that alone, and not of each key. */
	has: (session: string) => boolean;

	newSession: Signal<NewSession | undefined>;

	/** Forgets the new session when its text says nothing. */
	forgetEmpty: () => void;
};

/** Whether a draft says something. Blanks alone do not, and cannot be sent. */
export function isWritten(draft: string): boolean {
	return draft.trim() !== "";
}

export function createDrafts(): Drafts {
	const drafts = signal<ReadonlyMap<string, string>>(new Map());

	const written = computed(
		() => new Set([...drafts()].flatMap(([session, text]) => (isWritten(text) ? [session] : []))),
		{ equals: (previous, next) => previous.size === next.size && [...next].every((session) => previous.has(session)) },
	);

	const newSession = signal<NewSession>();

	return {
		read: (session) => drafts().get(session) ?? "",
		write: (session, text) => drafts.update((current) => new Map(current).set(session, text)),
		has: (session) => written().has(session),
		newSession,
		forgetEmpty: () => {
			if (!isWritten(newSession()?.prompt ?? "")) newSession.set(undefined);
		},
	};
}
