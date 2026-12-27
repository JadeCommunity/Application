import "@jade/icons/lucide.woff2";

import type {
	Agent,
	FailedPlugin,
	HostConnection,
	HostImage,
	Session as HostSession,
	HostState,
	ListState,
	OpenSessionChanges,
	PluginSettings,
	Project,
	RequestFailure,
	RequestOutcome,
	SessionOutcome,
} from "jade-client";

import { host, mount, Overlay, signal, Text } from "nsh";
import { Window } from "nsh/desktop";

import { Application } from "../../src/application";
import { WINDOW_BUTTONS_OFFSET } from "../../src/components/molecules/panel-header/measures";
import { listenToLinks } from "../../src/links/system";
import { openPreferences } from "../../src/preferences/state";
import { createHostSessions } from "../../src/sessions/host-source";

/** What the test sends as the event `lists`. */
type Lists = {
	agents?: Agent[];
	projects: Project[];
	sessions: HostSession[];
	removed?: string[];
	status?: ListState;
};

const calls = signal<string[]>([]);
const listeners: {
	state: (state: HostState) => void;
	agents: Parameters<HostConnection["onAgents"]>[0];
	plugins: Parameters<HostConnection["onPlugins"]>[0];
	session: (changes: OpenSessionChanges) => void;
	projects: Parameters<HostConnection["onProjects"]>[0];
	sessions: Parameters<HostConnection["onSessions"]>[0];
} = { state: () => {}, agents: () => {}, plugins: () => {}, session: () => {}, projects: () => {}, sessions: () => {} };

// The host hears of a call after the turn that made it, as over its socket. An effect of the application makes some.
const call = (name: string) => {
	queueMicrotask(() => calls.update((names) => [...names, name]));

	return Promise.resolve();
};

/** What the host has not answered yet, the oldest first. */
const unanswered: ((outcome: { kind: "done" } | { kind: "failed"; failure: RequestFailure }) => void)[] = [];

/** The plugins that the host did not load. */
let failedPlugins: FailedPlugin[] = [];

/** The session that the host gives for a new one. */
let created: HostSession | undefined;

/** Asks the host for something, which it does once the test sends the event `answer`. */
const ask = async (name: string) => {
	await call(name);

	return new Promise<RequestOutcome>((resolve) => unanswered.push(resolve));
};

const typeOf = (file: string) => `image/${file.slice(file.lastIndexOf(".") + 1)}`;

const imageOf = (file: string): HostImage => ({ file, mediaType: typeOf(file), width: 640, height: 480 });

/** The host is away, and gives no image. */
let isAway = false;

/** What the test does not play. */
const refuse = async (name: string) => {
	await call(name);

	return { kind: "failed" as const, failure: { reason: "other" as const, message: "the test does not play this" } };
};

/** A host that the test plays: it says what its state is and what its lists hold, and the window shows what it was asked. */
const connection: HostConnection = {
	onState: (listener) => {
		listeners.state = listener;
		listener({ kind: "connecting" });

		return () => {};
	},
	onAgents: (listener) => {
		listeners.agents = listener;

		return () => {};
	},
	onPlugins: (listener) => {
		listeners.plugins = listener;

		return () => {};
	},
	openStarted: () => () => {},
	onViews: () => () => {},
	openChanges: () => () => {},
	refreshChanges: () => refuse("refresh the changes"),
	readChangedFile: () => refuse("read a changed file"),
	openSession: (session, listener) => {
		void call(`open ${session}`);
		listeners.session = listener;

		return () => {
			listeners.session = () => {};
		};
	},
	onProjects: (listener) => {
		listeners.projects = listener;

		return () => {};
	},
	onSessions: (listener) => {
		listeners.sessions = listener;

		return () => {};
	},
	summarizeSession: async (session) => {
		await call(`summarize ${session}`);

		return null;
	},
	createSession: async ({ project, agent, model, mode }): Promise<SessionOutcome> => {
		const outcome = await ask(`create ${[project, agent, model?.model, model?.effort, mode].join(" ")}`);

		if (outcome.kind === "failed") return outcome;

		if (!created) throw new Error("The test gave no session.");

		return { kind: "done", session: created };
	},
	sendPrompt: (session, text, images) =>
		ask([`send ${text} to ${session}`, ...(images.length > 0 ? [`with ${images.join(" ")}`] : [])].join(" ")),
	cancelTurn: (session) => ask(`cancel ${session}`),
	cancelStarted: (session) => ask(`cancel under ${session}`),
	editQueuedPrompt: (session, prompt, text, images) =>
		ask(`change ${prompt} of ${session} to ${[text, ...images].join(" ")}`),
	removeQueuedPrompt: (session, prompt) => ask(`remove ${prompt} of ${session}`),
	moveQueuedPrompt: (session, prompt, before) => ask(`move ${prompt} of ${session} before ${before ?? "nothing"}`),
	sendQueuedPrompt: (session, prompt) => ask(`send ${prompt} of ${session} now`),
	continueQueue: (session) => ask(`continue ${session}`),
	chooseOption: (session, option, value, effort) =>
		ask(`choose ${[option, value, effort].filter(Boolean).join(" ")} for ${session}`),
	answerPermission: (session) => refuse(`allow for ${session}`),
	answerQuestion: (session) => refuse(`answer ${session}`),
	settleSession: async (session) => {
		await call(`settle ${session}`);

		return { kind: "done" };
	},
	deleteSession: (session, { works, started, startedWorking }) =>
		ask(`delete ${session} which ${works ? "works" : "rests"} with ${started} of which ${startedWorking} work`),
	bringBackSession: async (session) => {
		await call(`bring back ${session}`);

		return { kind: "done" };
	},
	refreshAgents: () => ask("look for the agents"),
	changeSetting: (plugin, key, value) => ask(`change ${key} of ${plugin} to ${JSON.stringify(value)}`),
	switchPlugin: (plugin, enabled, endsWork) => ask(`turn ${plugin} ${enabled ? "on" : "off"}, ends work: ${endsWork}`),
	failedPlugins: () => Promise.resolve({ kind: "done", plugins: failedPlugins }),
	addImage: async (bytes) => {
		await call(`add ${bytes.length} bytes`);

		return { kind: "added", image: imageOf("/images/pasted.png") };
	},
	addImageFiles: async (files) => {
		await call(`add ${files.join(" ")}`);

		return files.map((file) => ({ kind: "added", image: imageOf(`/images/${file.slice(file.lastIndexOf("/") + 1)}`) }));
	},
	fitImages: async (files, mediaTypes) => {
		await call(`fit ${files.join(" ")} for ${mediaTypes.join(" ")}`);

		// A computer that converts gives another file.
		return {
			images: files.map((file) =>
				mediaTypes.includes(typeOf(file)) ? imageOf(file) : imageOf(file.replace(/\.\w+$/, ".png")),
			),
			fit: true,
		};
	},
	forgetImages: (files) => call(`forget ${files.join(" ")}`),
	readImage: async (session, image) => {
		await call(`read ${image} of ${session}`);

		return isAway
			? { kind: "failed", failure: { reason: "hostAway" } }
			: { kind: "done", file: `/images/${image}.png` };
	},
	copyImage: (file) => refuse(`copy ${file}`),
	saveImage: (file, name) => refuse(`save ${file} as ${name}`),
	readDrafts: () => Promise.resolve([]),
	keepDraft: () => {},
	removeDraft: () => {},
	flushDrafts: () => Promise.resolve(),
	onDraftsSaved: () => () => {},
	addProject: (folder) => refuse(`add ${folder}`),
	renameProject: (project) => refuse(`rename ${project}`),
	chooseProjectIcon: (project) => refuse(`icon of ${project}`),
	chooseProjectColor: (project) => refuse(`color of ${project}`),
	removeProject: (project) => refuse(`remove ${project}`),
	tryAgain: () => {
		listeners.state({ kind: "connecting" });

		return call("try again");
	},
	openLog: () => call("open the log"),
};

host.on<HostState>("state", (state) => {
	isAway = state.kind !== "connected";
	listeners.state(state);
});

host.on<Lists>("lists", ({ agents = [], projects, sessions, removed = [], status = "ready" }) => {
	listeners.agents({ changed: agents, removed: [], status });
	listeners.projects({ changed: projects, removed: [], status });
	listeners.sessions({ changed: sessions, removed, status });
});

host.on<{ plugins: PluginSettings[]; failed?: FailedPlugin[] }>("plugins", ({ plugins, failed = [] }) => {
	failedPlugins = failed;
	listeners.plugins({ changed: plugins, removed: [], status: "ready" });
});

host.on<OpenSessionChanges>("session", (changes) => listeners.session(changes));
host.on<{ failure?: RequestFailure; session?: HostSession }>("answer", ({ failure, session }) => {
	created = session ?? created;
	unanswered.shift()?.(failure ? { kind: "failed", failure } : { kind: "done" });
});

const preferences = await openPreferences();
const source = createHostSessions(connection);

mount(() => (
	<Window id="main" title="Jade" titleBar={{ style: "hidden", controlsOffset: WINDOW_BUTTONS_OFFSET }}>
		<Application sessions={source} preferences={preferences} listenToLinks={listenToLinks} />
		<Overlay style={{ pointerEvents: "none" }}>
			<Text testID="calls">{`asked: ${calls().join(", ")}`}</Text>
		</Overlay>
	</Window>
));
