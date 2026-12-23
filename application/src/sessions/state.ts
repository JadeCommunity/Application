import type { Session } from "./session";
import type { Accessor, Signal } from "nsh";

import { signal } from "nsh";

/** The sessions the window shows: the open one, and the search over them. */
export type Sessions = {
	/** The sessions whose project or title holds the search. */
	found: Accessor<Session[]>;

	/** The open session. */
	open: Accessor<Session>;

	search: Signal<string>;
	select: (identifier: string) => void;

	/** Adds the person's message to the transcript of the open session. */
	send: (text: string) => void;
};

/** The sessions of `initial`, with the first one open. */
export function createSessions(initial: Session[]): Sessions {
	const all = signal(initial);
	const selected = signal(initial[0].identifier);
	const search = signal("");

	const open = () => all().find((candidate) => candidate.identifier === selected()) ?? all()[0];
	const found = () => {
		const text = search().trim().toLowerCase();

		return all().filter((candidate) => `${candidate.project} ${candidate.title}`.toLowerCase().includes(text));
	};

	const send = (text: string) => {
		all.update((sessions) =>
			sessions.map((candidate) =>
				candidate.identifier === selected()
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

	return { found, open, search, select: (identifier) => selected.set(identifier), send };
}
