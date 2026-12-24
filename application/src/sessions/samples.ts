import type { ControlData, SampleControls } from "./control-samples";
import type { Project, SessionStart } from "./control-source";
import type { Message, Session, SessionState } from "./session";
import type { SessionSource } from "./source";

import { signal } from "nsh";

import { findAgent } from "./agents";
import { createSampleControls } from "./control-samples";
import { agents } from "./fixtures";

const HOST = "MacBook Pro";

/** Sessions that live in the application alone. They stand in for a host in the tests and in `verify-application`. */
export type SampleSessions = SessionSource & {
	controls: SampleControls;

	/** The turn of a session ended. It is active until the person settles it. */
	endTurn: (identifier: string) => void;
};

/** The sessions with their controls. Without `data`, the projects are those of the sessions, and no agent asks. */
export function createSamples(initial: Session[], data: Partial<ControlData> = {}): SampleSessions {
	const all = signal(initial);

	const change = (identifier: string, update: (session: Session) => Session) => {
		all.update((sessions) =>
			sessions.map((candidate) => (candidate.identifier === identifier ? update(candidate) : candidate)),
		);
	};

	const changeState = (identifier: string, from: SessionState, to: SessionState) => {
		change(identifier, (session) => (session.state === from ? { ...session, state: to } : session));
	};

	const setState = (identifier: string, state: SessionState) =>
		change(identifier, (session) => ({ ...session, state }));

	const controls = createSampleControls(
		{ agents, projects: projectsOf(initial), ...data },
		{
			resume: (session) => setState(session, "working"),
			wait: (session) => setState(session, "waiting"),
			end: (session) => setState(session, "active"),
			agentOf: (session) => all().find((candidate) => candidate.identifier === session)?.agent ?? "unknown",
		},
	);

	const send = (identifier: string, text: string) => {
		change(identifier, (session) => {
			const message: Message = { identifier: String(session.transcript.length + 1), role: "person", text };
			const answered = { ...session, transcript: [...session.transcript, message] };

			// The turn of one that waits goes on, and so does its wait.
			return session.state === "waiting" ? answered : { ...answered, state: "working", ageMinutes: 0 };
		});
	};

	const start = (identifier: string, choice: SessionStart, text: string) => {
		const session: Session = {
			identifier,
			project: controls.projects().find((project) => project.identifier === choice.project)?.name,
			title: text.split("\n", 1)[0],
			host: HOST,
			agent: findAgent(choice.agent),
			state: "working",
			ageMinutes: 0,
			linesAdded: 0,
			linesRemoved: 0,
			transcript: [{ identifier: "1", role: "person", text }],
		};

		controls.start(identifier, choice);
		all.update((sessions) => [session, ...sessions]);
	};

	return {
		all,
		isLoaded: () => true,
		whenLoaded: (listener) => listener(),
		hasMessages: true,
		hostName: () => HOST,
		controls,
		send,
		start,
		endTurn: (identifier) => changeState(identifier, "working", "active"),
		settle: (identifier) => changeState(identifier, "active", "settled"),
		bringBack: (identifier) => changeState(identifier, "settled", "active"),
	};
}

function projectsOf(sessions: Session[]): Project[] {
	const names = new Set(sessions.flatMap(({ project }) => (project === undefined ? [] : [project])));

	return [...names].map((name) => ({
		identifier: name,
		name,
		folder: `/Users/person/Developer/${name}`,
		folderExists: true,
	}));
}
