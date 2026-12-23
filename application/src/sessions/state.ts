import type { Session, SessionSettings } from "./session";
import type { SessionSource } from "./source";
import type { Accessor, Signal } from "nsh";

import { signal } from "nsh";

import { holdsWords, searchable } from "../search";

/** The sessions of the profile, and the search over them. */
export type Sessions = SessionSource & {
	/** The sessions that hold every word of the search. */
	found: Accessor<Session[]>;

	search: Signal<string>;

	/** The session with that identifier, if there is one. */
	find: (identifier: string | undefined) => Session | undefined;

	/** The settings of the last session of a project, or nothing when no session has that project. */
	settingsOf: (project: string) => SessionSettings | undefined;
};

/** What a search finds a session by: its project, its title and its host. */
export function sessionText(session: Pick<Session, "project" | "title" | "host">): string {
	return searchable(`${session.project} ${session.title} ${session.host}`);
}

export function createSessions(source: SessionSource): Sessions {
	const { all } = source;
	const search = signal("");

	const find = (identifier: string | undefined) => all().find((candidate) => candidate.identifier === identifier);
	const found = () => all().filter((candidate) => holdsWords(sessionText(candidate), search()));

	const settingsOf = (project: string) => {
		const last = all().find((candidate) => candidate.project === project);

		return last && { project, host: last.host, agent: last.agent, model: last.model, effort: last.effort };
	};

	return { ...source, found, search, find, settingsOf };
}
