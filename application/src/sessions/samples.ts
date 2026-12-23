import type { Message, Session, SessionSettings, SessionState } from "./session";
import type { SessionSource } from "./source";

import { signal } from "nsh";

/** Sessions that live in the application alone. They stand in for a host in the tests and in `verify-application`. */
export type SampleSessions = SessionSource & {
	/** The turn of a session ended. It is active until the person settles it. */
	endTurn: (identifier: string) => void;
};

export function createSamples(initial: Session[]): SampleSessions {
	const all = signal(initial);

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
		isLoaded: () => true,
		whenLoaded: (listener) => listener(),
		hasMessages: true,
		send,
		start,
		endTurn: (identifier) => changeState(identifier, "working", "active"),
		settle: (identifier) => changeState(identifier, "active", "settled"),
		bringBack: (identifier) => changeState(identifier, "settled", "active"),
	};
}
