import type { Session } from "./session";
import type { SessionSource } from "./source";
import type { ModelMemory, Starting, UsedModel } from "./starting";
import type { Accessor, Signal } from "nsh";

import { signal } from "nsh";
import { t } from "nsh/i18n";

import { holdsWords, searchable } from "../search";
import { createStarting } from "./starting";

/** The sessions of the profile, and the search over them. */
export type Sessions = SessionSource & {
	/** The sessions that hold every word of the search. */
	found: Accessor<Session[]>;

	search: Signal<string>;

	/** The session with that identifier, if there is one. */
	find: (identifier: string | undefined) => Session | undefined;

	starting: Starting;
};

/** Keeps the model that was used last until the application closes. */
function createModelMemory(): ModelMemory {
	const last = signal<UsedModel>();

	return { last, keep: (used) => last.set(used) };
}

/** The name of the project of a session, or that it has none. */
export function nameProject(project: string | undefined): string {
	return project ?? t("project.none");
}

/** What a search finds a session by, which its row shows: its project, its title and its host. */
export function sessionText(session: Pick<Session, "project" | "title" | "host">): string {
	return searchable(`${nameProject(session.project)} ${session.title} ${session.host}`);
}

export function createSessions(source: SessionSource, memory = createModelMemory()): Sessions {
	const { all } = source;
	const search = signal("");

	const find = (identifier: string | undefined) => all().find((candidate) => candidate.identifier === identifier);
	const found = () => all().filter((candidate) => holdsWords(sessionText(candidate), search()));

	return { ...source, found, search, find, starting: createStarting(source, memory) };
}
