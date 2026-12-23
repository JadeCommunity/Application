import { signal } from "nsh";

/** What the person wrote and did not send. */
export type Drafts = {
	/** The draft of a session, which the session keeps while another is open. */
	read: (session: string) => string;

	write: (session: string, text: string) => void;
};

export function createDrafts(): Drafts {
	const drafts = signal<ReadonlyMap<string, string>>(new Map());

	return {
		read: (session) => drafts().get(session) ?? "",
		write: (session, text) => drafts.update((current) => new Map(current).set(session, text)),
	};
}
