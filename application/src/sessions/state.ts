import type { ProjectLook } from "./project-look";
import type { Session } from "./session";
import type { SessionSource } from "./source";
import type { ModelMemory, Starting, UsedModel } from "./starting";
import type { Accessor, Signal } from "nsh";

import { computed, signal } from "nsh";
import { t } from "nsh/i18n";

import { createSearch, searchable } from "../search";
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

/** What the mark of a session is drawn from. A project that its host does not list has only a name. */
export function lookOf({ project, projectLook }: Pick<Session, "project" | "projectLook">): ProjectLook | undefined {
	return projectLook ?? (project === undefined ? undefined : { name: project });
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

	// The texts stay from one key of the search to the next, and nothing writes them before the person searches.
	const texts = computed(() => all().map((session) => ({ session, text: sessionText(session) })));

	const found = computed(() => {
		const query = search();

		if (query.trim() === "") return all();

		const isFound = createSearch(query);

		return texts().flatMap(({ session, text }) => (isFound(text) ? [session] : []));
	});

	return { ...source, found, search, find, starting: createStarting(source, memory) };
}
