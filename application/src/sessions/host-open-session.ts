import type {
	HostAsk,
	HostClosedAsk,
	HostEntry,
	HostOption,
	HostOptionCategory,
	HostTurn,
	HostUsage,
	ListState,
	OpenSessionChanges,
	RequestFailure,
	TranscriptChanges,
} from "jade-client";

/** The session that the person has open, as far as the host has brought it. */
export type OpenHostSession = {
	/** It is `loading` until the host has sent it, and again after the host restarted. What it had stays meanwhile. */
	status: ListState;

	/** Why it stopped, when its status is `failed`. */
	failure?: RequestFailure;

	/** The messages, the tool calls and the changes of files. An entry that did not change stays the same object. */
	transcript: readonly HostEntry[];

	/** The turn that runs or the last one, once the host has sent the session. */
	turn?: HostTurn;

	/** What the person can change, such as the model. Empty until the agent said what it offers. */
	options: readonly HostOption[];

	/** What waits for the person. */
	waiting: readonly HostAsk[];

	/** What stopped waiting since the session is open, in order. */
	closed: readonly HostClosedAsk[];

	/** The tokens in its context and its cost, as far as its agent says them. */
	usage: HostUsage;
};

/** A session of which the host has brought nothing yet. */
export const UNOPENED_SESSION: OpenHostSession = {
	status: "loading",
	transcript: [],
	options: [],
	waiting: [],
	closed: [],
	usage: {},
};

/** The open session with what changed in it. A part without a change stays the same object. */
export function applySessionChanges(session: OpenHostSession, changes: OpenSessionChanges): OpenHostSession {
	return {
		status: changes.status,
		failure: changes.failure ?? undefined,
		transcript: changes.transcript
			? applyTranscriptChanges(session.transcript, changes.transcript)
			: session.transcript,
		turn: changes.turn ?? session.turn,
		options: changes.options ?? session.options,
		waiting: changes.waiting ?? session.waiting,
		closed: changes.closed.length > 0 ? [...session.closed, ...changes.closed] : session.closed,
		usage: changes.usage ?? session.usage,
	};
}

/** What the person can change of a session about `category`, such as its model. An agent can have none. */
export function optionOf(session: OpenHostSession, category: HostOptionCategory): HostOption | undefined {
	return session.options.find((option) => option.category === category);
}

function applyTranscriptChanges(transcript: readonly HostEntry[], changes: TranscriptChanges): readonly HostEntry[] {
	// A copy of the first ones. For a long transcript QuickJS makes it several times faster than `slice` or a spread do.
	const next = transcript.toSpliced(changes.length);

	for (const { index, entry } of changes.entries) next[index] = entry;

	for (const { index, block, kind, text, thoughtMilliseconds } of changes.pieces) {
		const entry = next[index];

		if (entry?.kind !== "message") continue;

		const blocks = entry.blocks.slice();
		blocks[block] = { kind, text: (blocks[block]?.text ?? "") + text, thoughtMilliseconds };
		next[index] = { ...entry, blocks };
	}

	return next;
}
