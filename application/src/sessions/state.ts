import type { Message, Session, SessionSettings, SessionState } from "./session";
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

	/** Adds the person's message to the transcript of a session, which starts a turn. A settled one is active again. */
	send: (identifier: string, text: string) => void;

	/** Starts a session with the person's first message. */
	start: (identifier: string, settings: SessionSettings, text: string) => void;

	/** The turn of a session ended. It is active until the person settles it. */
	endTurn: (identifier: string) => void;

	/** Puts an active session out of the way, as `session/settle` of a host does. */
	settle: (identifier: string) => void;

	/** Makes a settled session active again. A host does that only with a prompt, because it has no method for it. */
	bringBack: (identifier: string) => void;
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

	const change = (identifier: string, update: (session: Session) => Session) => {
		all.update((sessions) =>
			sessions.map((candidate) => (candidate.identifier === identifier ? update(candidate) : candidate)),
		);
	};

	const changeState = (identifier: string, from: SessionState, to: SessionState) => {
		change(identifier, (session) => (session.state === from ? { ...session, state: to } : session));
	};

	const send = (identifier: string, text: string) => {
		change(identifier, (session) => {
			const message: Message = { identifier: String(session.transcript.length + 1), role: "person", text };
			const answered = { ...session, transcript: [...session.transcript, message] };

			// The turn of one that waits goes on, and so does its wait.
			return session.state === "waiting" ? answered : { ...answered, state: "working", ageMinutes: 0 };
		});
	};

	const start = (identifier: string, settings: SessionSettings, text: string) => {
		const session: Session = {
			...settings,
			identifier,
			title: text.split("\n", 1)[0],
			state: "working",
			ageMinutes: 0,
			linesAdded: 0,
			linesRemoved: 0,
			transcript: [{ identifier: "1", role: "person", text }],
		};

		all.update((sessions) => [session, ...sessions]);
	};

	return {
		all,
		found,
		search,
		find,
		settingsOf,
		send,
		start,
		endTurn: (identifier) => changeState(identifier, "working", "active"),
		settle: (identifier) => changeState(identifier, "active", "settled"),
		bringBack: (identifier) => changeState(identifier, "settled", "active"),
	};
}
