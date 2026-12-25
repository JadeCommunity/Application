import type { Length } from "./data";
import type { HostConnection, Session as HostSession, OpenSessionChanges, TranscriptEntry } from "jade-client";

import { host, mount, Text } from "nsh";
import { Window } from "nsh/desktop";

import { createLostConnection } from "../../src/host/open";
import { createHostSessions } from "../../src/sessions/host-source";
import { openWindow } from "../../src/window";
import { agents, createPieces, createSessionList, createSnapshot, LENGTHS, projects } from "./data";

/**
 * The application of a person with long transcripts and a host that answers at once, for `work.test.tsx` and for
 * `application/scripts/measure.ts`. What a real host adds is its own time and that of `jade-client`.
 */

/** How many sessions there are, and how many of them are settled. A test can say it. */
type Sessions = { sessions: number; settled: number };

const { sessions, settled }: Sessions = { sessions: 30, settled: 20, ...(host.params as Partial<Sessions>) };

const stop = () => {};

/** Gives a listener all that there is, once. */
const give =
	<Changes,>(changes: Changes) =>
	(listener: (changes: Changes) => void) => {
		listener(changes);

		return stop;
	};

let list: Parameters<HostConnection["onSessions"]>[0] = () => {};
let follow: ((changes: OpenSessionChanges) => void) | undefined;

/** How many entries the open session has. */
let length = 0;

const connection: HostConnection = {
	...createLostConnection("It is played."),
	onState: give({ kind: "connected" }),
	onAgents: give({ changed: agents, removed: [], status: "ready" }),
	onProjects: give({ changed: projects, removed: [], status: "ready" }),
	onSessions: (listener) => {
		list = listener;
		listener({ changed: createSessionList(sessions, settled), removed: [], status: "ready" });

		return stop;
	},
	openSession: (session, listener) => {
		follow = listener;
		length = LENGTHS[session as Length] ?? LENGTHS.short;

		const snapshot = createSnapshot(length);

		setTimeout(() => {
			if (follow === listener) listener(snapshot);
		}, 0);

		return () => {
			if (follow === listener) follow = undefined;
		};
	},
};

/** One session of the list changes, as when its turn starts or ends. */
function changeSession(state: HostSession["state"]) {
	const session = createSessionList(sessions, settled).at(5);

	if (session) list({ changed: [{ ...session, state }], removed: [], status: "ready" });
}

function beginAnswer() {
	length += 1;

	const entry: TranscriptEntry = { type: "message", identifier: `answer/${length}`, role: "assistant", content: [] };

	follow?.({
		status: "ready",
		transcript: { length, entries: [{ index: length - 1, entry }], pieces: [] },
		turn: { state: "running", startedAt: Date.now() },
		closed: [],
	});
}

/** The agent ran 40 commands, and begins to think. */
function beginRun() {
	const calls = Array.from({ length: 40 }, (_, step): TranscriptEntry => ({
		type: "toolCall",
		identifier: `step/${step}`,
		title: `Run the tests of part ${step}`,
		category: "execute",
		status: "completed",
		command: { text: `bun test part-${step}`, description: `Run the tests of part ${step}` },
		content: [],
		locations: [],
	}));

	const thought: TranscriptEntry = { type: "message", identifier: "thought", role: "assistant", content: [] };
	const entries = [...calls, thought].map((entry, step) => ({ index: length + step, entry }));
	length += entries.length;

	follow?.({
		status: "ready",
		transcript: { length, entries, pieces: [] },
		turn: { state: "running", startedAt: Date.now() },
		closed: [],
	});
}

function addPiece(text: string, type: "text" | "thinking" = "text") {
	const pieces = [{ index: length - 1, block: 0, content: { type, text } } as const];

	follow?.({ status: "ready", transcript: { length, entries: [], pieces }, closed: [] });
}

function endAnswer() {
	follow?.({ status: "ready", turn: { state: "idle", stopReason: "turnEnded" }, closed: [] });
}

/** The agent writes an answer of 1,500 characters, about as fast as a model does. */
function stream() {
	const pieces = createPieces(1500);

	beginAnswer();

	const timer = setInterval(() => {
		const text = pieces.shift();

		if (text !== undefined) return addPiece(text);

		clearInterval(timer);
		endAnswer();
	}, 20);
}

const ACTIONS = {
	"many sessions": () => list({ changed: createSessionList(1000, 0), removed: [], status: "ready" }),
	"turn starts": () => changeSession("working"),
	"turn ends": () => changeSession("active"),
	"answer begins": beginAnswer,
	piece: () => addPiece("and more "),
	"run begins": beginRun,
	"thought goes on": () => addPiece("and more ", "thinking"),
	stream,
} satisfies Record<string, () => void>;

await openWindow(createHostSessions(connection));

// In a window of its own, because `nsh test --attach` gives a running application only presses and keys.
mount(() => (
	<Window id="actions" title="Actions" defaultSize={{ width: 300, height: 300 }}>
		<Each of={Object.entries(ACTIONS)} key={([name]) => name}>
			{(action) => (
				<Text testID={action()[0]} onPress={() => action()[1]()}>
					{action()[0]}
				</Text>
			)}
		</Each>
	</Window>
));
