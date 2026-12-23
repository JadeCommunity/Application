import type { Session } from "./session";
import type { Accessor, Signal } from "nsh";

import { signal } from "nsh";

/** The sessions of the profile, and the search over them. */
export type Sessions = {
	/** The sessions whose project or title holds the search. */
	found: Accessor<Session[]>;

	search: Signal<string>;

	/** The session with that identifier, if there is one. */
	find: (identifier: string | undefined) => Session | undefined;

	/** Adds the person's message to the transcript of a session. */
	send: (identifier: string, text: string) => void;
};

export function createSessions(initial: Session[]): Sessions {
	const all = signal(initial);
	const search = signal("");

	const find = (identifier: string | undefined) => all().find((candidate) => candidate.identifier === identifier);
	const found = () => {
		const text = search().trim().toLowerCase();

		return all().filter((candidate) => `${candidate.project} ${candidate.title}`.toLowerCase().includes(text));
	};

	const send = (identifier: string, text: string) => {
		all.update((sessions) =>
			sessions.map((candidate) =>
				candidate.identifier === identifier
					? {
							...candidate,
							transcript: [
								...candidate.transcript,
								{
									identifier: String(candidate.transcript.length + 1),
									role: "person" as const,
									text,
								},
							],
						}
					: candidate,
			),
		);
	};

	return { found, search, find, send };
}
