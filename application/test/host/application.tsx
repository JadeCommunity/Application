import "@jade/icons/lucide.woff2";

import type { HostConnection, HostProject, HostSession, HostState, ListState } from "jade-client";

import { host, mount, Overlay, signal, Text } from "nsh";
import { Window } from "nsh/desktop";

import { Application } from "../../src/application";
import { WINDOW_BUTTONS_OFFSET } from "../../src/components/molecules/panel-header/measures";
import { listenToLinks } from "../../src/links/system";
import { openPreferences } from "../../src/preferences/state";
import { createHostSessions } from "../../src/sessions/host-source";

/** What the test sends as the event `lists`. */
type Lists = { projects: HostProject[]; sessions: HostSession[]; status?: ListState };

const calls = signal<string[]>([]);
const listeners: {
	state: (state: HostState) => void;
	projects: Parameters<HostConnection["onProjects"]>[0];
	sessions: Parameters<HostConnection["onSessions"]>[0];
} = { state: () => {}, projects: () => {}, sessions: () => {} };

const call = (name: string) => {
	calls.update((names) => [...names, name]);

	return Promise.resolve();
};

/** What the test does not play. */
const refuse = async (name: string) => {
	await call(name);

	return { kind: "failed" as const, failure: { kind: "other" as const, reason: "the test does not play this" } };
};

/** A host that the test plays: it says what its state is and what its lists hold, and the window shows what it was asked. */
const connection: HostConnection = {
	onState: (listener) => {
		listeners.state = listener;
		listener({ kind: "connecting" });

		return () => {};
	},
	onAgents: () => () => {},
	openSession: () => () => {},
	onProjects: (listener) => {
		listeners.projects = listener;

		return () => {};
	},
	onSessions: (listener) => {
		listeners.sessions = listener;

		return () => {};
	},
	createSession: () => refuse("create a session"),
	sendPrompt: (session) => refuse(`send to ${session}`),
	cancelTurn: (session) => refuse(`cancel ${session}`),
	chooseOption: (session) => refuse(`choose for ${session}`),
	answerPermission: (session) => refuse(`allow for ${session}`),
	answerQuestion: (session) => refuse(`answer ${session}`),
	settleSession: async (session) => {
		await call(`settle ${session}`);

		return { kind: "done" };
	},
	bringBackSession: async (session) => {
		await call(`bring back ${session}`);

		return { kind: "done" };
	},
	pickFolder: async () => {
		await call("pick a folder");

		return { kind: "cancelled" };
	},
	addProject: (folder) => refuse(`add ${folder}`),
	renameProject: (project) => refuse(`rename ${project}`),
	removeProject: (project) => refuse(`remove ${project}`),
	tryAgain: () => {
		listeners.state({ kind: "connecting" });

		return call("try again");
	},
	openLog: () => call("open the log"),
};

host.on<HostState>("state", (state) => listeners.state(state));
host.on<Lists>("lists", ({ projects, sessions, status = "ready" }) => {
	listeners.projects({ changed: projects, removed: [], status });
	listeners.sessions({ changed: sessions, removed: [], status });
});

const preferences = await openPreferences("Default");
const source = createHostSessions(connection);

mount(() => (
	<Window id="main" title="Jade" titleBar={{ style: "hidden", controlsOffset: WINDOW_BUTTONS_OFFSET }}>
		<Application profile="Default" sessions={source} preferences={preferences} listenToLinks={listenToLinks} />
		<Overlay style={{ pointerEvents: "none" }}>
			<Text testID="calls">{`asked: ${calls().join(", ")}`}</Text>
		</Overlay>
	</Window>
));
