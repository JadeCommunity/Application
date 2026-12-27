import type {
	Ask,
	ConfigurationOption,
	ConfigurationOptionCategory,
	ContentBlock,
	CurrentTurn,
	ListState,
	OpenSessionChanges,
	PromptQueue,
	RequestFailure,
	SelectControl,
	SlashCommand,
	TranscriptChanges,
	TranscriptEntry,
	Usage,
} from "jade-client";

import { textOf } from "./transcript";

/** The session that the person has open, as far as the host has brought it. */
export type OpenHostSession = {
	/** It is `loading` until the host has sent it, and again after the host restarted. What it had stays meanwhile. */
	status: ListState;

	/** Why it stopped, when its status is `failed`. */
	failure?: RequestFailure;

	/** The messages, the tool calls and the changes of files. An entry that did not change stays the same object. */
	transcript: readonly TranscriptEntry[];

	/** The turn that runs or the last one, once the host has sent the session. */
	turn?: CurrentTurn;

	/** What the person can change, such as the model. Empty until the agent said what it offers. */
	options: readonly ConfigurationOption[];

	/** The commands that a message can begin with. Empty until the agent said them, and for one that has none. */
	commands: readonly SlashCommand[];

	/** What waits for the person. */
	waiting: readonly Ask[];

	/** What stopped waiting since the session is open, in order. */
	closed: readonly Ask[];

	/** The tokens in its context and its cost, as far as its agent says them. */
	usage: Usage;

	/** The prompts that wait for the turn to end. One whose turn starts leaves together with the message that it becomes. */
	queue: PromptQueue;
};

/** A session of which the host has brought nothing yet. */
export const UNOPENED_SESSION: OpenHostSession = {
	status: "loading",
	transcript: [],
	options: [],
	commands: [],
	waiting: [],
	closed: [],
	usage: {},
	queue: { prompts: [] },
};

/** The open session with what changed in it. A part without a change stays the same object. */
export function applySessionChanges(session: OpenHostSession, changes: OpenSessionChanges): OpenHostSession {
	return {
		status: changes.status,
		failure: changes.failure,
		transcript: changes.transcript
			? applyTranscriptChanges(session.transcript, changes.transcript)
			: session.transcript,
		turn: changes.turn ?? session.turn,
		options: changes.options ?? session.options,
		commands: changes.commands ?? session.commands,
		waiting: changes.waiting ?? session.waiting,
		closed: changes.closed.length > 0 ? [...session.closed, ...changes.closed] : session.closed,
		usage: changes.usage ?? session.usage,
		queue: changes.queue ?? session.queue,
	};
}

/** What the person can choose of a session about `category`, such as its model. An agent can have none. */
export function optionOf(
	session: OpenHostSession,
	category: ConfigurationOptionCategory,
): (SelectControl & Pick<ConfigurationOption, "identifier">) | undefined {
	const option = session.options.find((candidate) => candidate.category === category);

	return option?.control.type === "select" ? { ...option.control, identifier: option.identifier } : undefined;
}

function applyTranscriptChanges(
	transcript: readonly TranscriptEntry[],
	changes: TranscriptChanges,
): readonly TranscriptEntry[] {
	// A copy of the first ones. For a long transcript QuickJS makes it several times faster than `slice` or a spread do.
	const next = transcript.toSpliced(changes.length);

	for (const { index, entry } of changes.entries) next[index] = entry;

	for (const { index, block, content: piece } of changes.pieces) {
		const entry = next[index];

		if (entry?.type !== "message") continue;

		const content = entry.content.slice();
		content[block] = goOn(content[block], piece);
		next[index] = { ...entry, content };
	}

	return next;
}

/** A block with the piece that came to its end. The piece has the times of all of a thought. */
function goOn(block: ContentBlock | undefined, piece: ContentBlock): ContentBlock {
	if (!block || (piece.type !== "text" && piece.type !== "thinking")) return piece;

	return { ...piece, text: textOf(block) + piece.text };
}
