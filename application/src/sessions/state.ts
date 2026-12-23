import type { Session, SessionSettings } from "./session";
import type { Accessor, Signal } from "nsh";

import { signal } from "nsh";

import { holdsWords, searchable } from "../search";

/** The sessions of the profile, and the search over them. */
export type Sessions = {
	/** Every session, whatever the search. */
	all: Accessor<Session[]>;

	/** The sessions that hold every word of the search. */
	found: Accessor<Session[]>;

	search: Signal<string>;

	/** The session with that identifier, if there is one. */
	find: (identifier: string | undefined) => Session | undefined;

	/** The settings of the last session of a project, or nothing when no session has that project. */
	settingsOf: (project: string) => SessionSettings | undefined;

	/** Adds the person's message to the transcript of a session. */
	send: (identifier: string, text: string) => void;

	/** Starts a session with the person's first message, and gives its identifier. */
	start: (settings: SessionSettings, text: string) => string;
};

/** What a search finds a session by: its project, its title and its host. */
export function sessionText(session: Pick<Session, "project" | "title" | "host">): string {
	return searchable(`${session.project} ${session.title} ${session.host}`);
}

export function createSessions(initial: Session[]): Sessions {
	const all = signal(initial);
	const search = signal("");

	const find = (identifier: string | undefined) => all().find((candidate) => candidate.identifier === identifier);
	const found = () => all().filter((candidate) => holdsWords(sessionText(candidate), search()));

	const settingsOf = (project: string) => {
		const last = all().find((candidate) => candidate.project === project);

		return last && { project, host: last.host, agent: last.agent, model: last.model, effort: last.effort };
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

	const start = (settings: SessionSettings, text: string) => {
		const session: Session = {
			...settings,
			identifier: crypto.randomUUID(),
			title: text.split("\n", 1)[0],
			state: "working",
			ageMinutes: 0,
			linesAdded: 0,
			linesRemoved: 0,
			transcript: [{ identifier: "1", role: "person", text }],
		};

		all.update((sessions) => [session, ...sessions]);

		return session.identifier;
	};

	return { all, found, search, find, settingsOf, send, start };
}
