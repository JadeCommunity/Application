import type { SessionSettings } from "./session";
import type { Signal } from "nsh";

import { signal } from "nsh";

/** A session that waits for the person to send its first prompt. */
export type NewSession = {
	settings: SessionSettings;
	prompt: string;

	/** Whether the prompt came with a link, so that someone else may have written it. */
	fromLink: boolean;
};

/** What the person wrote and did not send. */
export type Drafts = {
	/** The draft of a session, which the session keeps while another is open. */
	read: (session: string) => string;

	write: (session: string, text: string) => void;

	newSession: Signal<NewSession | undefined>;
};

export function createDrafts(): Drafts {
	const drafts = signal<ReadonlyMap<string, string>>(new Map());

	return {
		read: (session) => drafts().get(session) ?? "",
		write: (session, text) => drafts.update((current) => new Map(current).set(session, text)),
		newSession: signal<NewSession>(),
	};
}
