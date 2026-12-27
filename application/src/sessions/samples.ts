import type { ChangesSource } from "../changes/source";
import type { SamplePlugins } from "../plugins/samples";
import type { DraftStore } from "./draft-store";
import type { Session, SessionState } from "./session";
import type { SessionSource } from "./source";
import type { StartedWork } from "./started";
import type {
	Agent,
	Ask,
	AskSummary,
	ChangedContent,
	ChangeMarks,
	ChangesParameters,
	Comparison,
	ConfigurationOption,
	ConfigurationOptionChoice,
	CurrentTurn,
	FileSearchOutcome,
	HostImage,
	ImageContent,
	ImageOutcome,
	OpenChanges,
	Project,
	PromptQueue,
	QueuedPrompt,
	RequestFailure,
	RequestOutcome,
	SessionCreateParameters,
	SlashCommand,
	StopReason,
	TranscriptEntry,
	Usage,
} from "jade-client";

import { batch, Image, signal } from "nsh";
import { t } from "nsh/i18n";

import { followChanges } from "../changes/follow";
import { createSamplePlugins } from "../plugins/samples";
import { createSearch, searchable } from "../search";
import { agentIdentifier, findAgent } from "./agents";
import { createMemoryStore } from "./draft-store";
import { agents as defaultAgents, plugins as defaultPlugins } from "./fixtures";
import { UNOPENED_SESSION } from "./host-open-session";
import { personContent } from "./messages";
import { copyPicture, pictures } from "./pictures";
import { addCosts, NOTHING_STARTED } from "./started";

const HOST = "MacBook Pro";

/** The plugin that gives the view of the changes here. */
const CHANGES_PLUGIN = "git";

const DONE: RequestOutcome = { kind: "done" };

/** The most prompts that wait, as in `jade-protocol`. */
const MAXIMUM_QUEUED_PROMPTS = 20;

/** The most files that a search gives, as in a host. */
const MAXIMUM_FOUND_FILES = 50;

/** A session of the samples with its transcript, which a host gives apart from its list. */
export type SampleSession = Session & {
	transcript: TranscriptEntry[];

	/** What its last turn ended with, when it runs none. */
	turn?: Omit<CurrentTurn, "state">;

	/** What its agent says about its context and its cost. */
	usage?: Usage;
};

/** What a plugin says about the changes of the sessions, in the place of git. */
export type SampleChanges = {
	/** By the session. Of one that is not here, the plugin finds no repository. */
	told: Readonly<Record<string, Partial<Record<Comparison, SampleTold>>>>;

	/** The change of a file, by its path. */
	files: Readonly<Record<string, ChangedContent>>;
};

type SampleTold = Pick<OpenChanges, "repositories" | "problem">;

/** What the samples offer to choose from, and what their agents ask. */
export type SampleData = {
	agents: Agent[];
	projects: Project[];
	plugins: SamplePlugins;

	/** What the agents are after the person had the host look for them again. */
	refreshedAgents: Agent[];

	/** What "New project" brings, one each time, in the place of a folder that the person picks. */
	newProjects: Project[];

	/** What the agents wait for, by the identifier of the session. */
	requests: Readonly<Record<string, Ask[]>>;

	/** The names of the pictures that the dialog for images brings each time, in the place of files that a person picks. */
	pickedImages: string[];

	/** What waits for the turn to end, by the identifier of the session. */
	queues: Readonly<Record<string, PromptQueue>>;

	/** Where the drafts are, in the place of the disk, and the images in them. */
	drafts: DraftStore;
	images: HostImage[];

	/** What a plugin says about the changes of the sessions. Without it no plugin gives a view of them. */
	changes: SampleChanges;

	/** The paths of the files of each project, by its name. A folder ends with a slash. */
	files: Readonly<Record<string, readonly string[]>>;

	/** The commands of each agent, by its identifier. */
	commands: Readonly<Record<string, readonly SlashCommand[]>>;

	/** What sessions started with. One that is not here has the first model of its agent. */
	starts: Readonly<Record<string, SessionCreateParameters>>;
};

/** Sessions that live in the application alone. They stand in for a host in the tests and in `verify-application`. */
export type SampleSessions = SessionSource & {
	/**
	 * The turn of a session ended. After one that finished, the next prompt of the queue goes, and otherwise the queue pauses.
	 * Without one the session is active until the person settles it.
	 */
	endTurn: (identifier: string, end?: Omit<CurrentTurn, "state">) => void;

	/** Changes the transcript of a session, as its agent does. */
	changeTranscript: (identifier: string, change: (transcript: TranscriptEntry[]) => TranscriptEntry[]) => void;

	/** The agent of a session says how much it used. */
	setUsage: (identifier: string, usage: Usage) => void;

	/** Another client changed the queue of a session, or the host paused it. */
	setQueue: (identifier: string, change: (queue: PromptQueue) => PromptQueue) => void;

	/** The agent of a session asks for one thing more, or changes what it asks under an identifier. */
	ask: (session: string, request: Ask) => void;

	/** The host does not have a session any more, as when another client removed its project. */
	removeSession: (session: string) => void;

	/** Another client answers the first request of a session. */
	answerElsewhere: (session: string, name?: string) => void;

	/** The plugin says something else about the changes of a session, or nothing any more. */
	setChanges: (session: string, told: Partial<Record<Comparison, SampleTold>> | undefined) => void;

	/** The plugin has another change of a file. */
	setChangedFile: (path: string, content: ChangedContent) => void;

	/** The plugin marks something else on a session. */
	setMarks: (session: string, marks: ChangeMarks | undefined) => void;

	/** The person turned the plugin of the changes off, or on again. */
	setChangesPlugin: (isOn: boolean) => void;

	/** Every request fails with this from now on, as with a host that is away, until there is no failure. */
	setFailure: (failure: RequestFailure | undefined) => void;

	/**
	 * Holds the answers to every request from now on, or gives them all. A test sees so what shows before an answer, however
	 * slow the machine is.
	 */
	setHeld: (isHeld: boolean) => void;
};

/** What a session has besides what the list shows of it. */
type Details = Pick<SampleSession, "transcript" | "turn" | "usage"> & {
	queue: PromptQueue;
	start: SessionCreateParameters;
	waiting: Ask[];
	closed: Ask[];
};

/** The sessions with what they offer. Without `data`, the projects are those of the sessions, and no agent asks. */
export function createSamples(initial: SampleSession[], data: Partial<SampleData> = {}): SampleSessions {
	const { requests = {}, starts = {}, queues = {} } = data;
	const agents = signal(data.agents ?? defaultAgents);
	const projects = signal(data.projects ?? projectsOf(initial));
	const all = signal<Session[]>(
		initial.map(({ transcript: _transcript, turn: _turn, usage: _usage, ...session }) => {
			const project = projects().find(({ identifier, name }) =>
				session.projectIdentifier === undefined ? name === session.project : identifier === session.projectIdentifier,
			);

			return {
				...session,
				projectIdentifier: project?.identifier,
				projectLook: project,
				folder: project?.folder,
				queuePaused: queues[session.identifier]?.paused !== undefined,
				wokenTooOften: queues[session.identifier]?.paused === "wokenTooOften",
			};
		}),
	);

	const newProjects = [...(data.newProjects ?? [])];

	const details = signal<ReadonlyMap<string, Details>>(
		new Map(
			initial.map(({ identifier, agent, transcript, turn, usage }) => [
				identifier,
				{
					transcript,
					turn,
					usage,
					queue: queues[identifier] ?? { prompts: [] },
					start: starts[identifier] ?? { agent: agentIdentifier(agent) ?? "" },
					waiting: requests[identifier] ?? [],
					closed: [],
				},
			]),
		),
	);

	/** The images that the person added, by what `Image` shows them from. */
	const images = new Map((data.images ?? []).map((image) => [image.file, image]));

	const keepImage = (image: HostImage, name?: string): ImageOutcome => {
		// A picture can be added twice, and each one is an image of its own.
		const kept = { ...image, file: images.has(image.file) ? copyPicture(image.file, images.size) : image.file };
		images.set(kept.file, kept);

		return { kind: "added", image: kept, name };
	};

	/** An image of a draft as the transcript names it. The samples name each by what shows it. */
	const describeImage = (file: string): ImageContent => ({
		image: file,
		mediaType: "image/png",
		length: 0,
		width: images.get(file)?.width ?? 0,
		height: images.get(file)?.height ?? 0,
	});

	const changedFiles = new Map(Object.entries(data.changes?.files ?? {}));
	const toldChanges = new Map(Object.entries(data.changes?.told ?? {}));
	const changesListeners = new Set<() => void>();
	const changesPluginListeners: ((plugins: readonly string[]) => void)[] = [];
	let isChangesPluginOn = data.changes !== undefined;

	const changesPlugins = () => (isChangesPluginOn ? [CHANGES_PLUGIN] : []);

	/** What the plugin says about a session. It answers after a moment, and then with each change. */
	const openChanges = ({ session, comparison }: ChangesParameters, listener: (told: OpenChanges) => void) => {
		const tell = () => {
			const { repositories, problem } = toldChanges.get(session)?.[comparison] ?? {};

			// A host keeps the list of before beside a problem.
			listener({ status: "ready", repositories: repositories ?? (problem === undefined ? [] : undefined), problem });
		};

		const answer = () => void pass().then(tell);

		answer();
		changesListeners.add(answer);

		return () => void changesListeners.delete(answer);
	};

	const changes: ChangesSource = {
		onPlugins: (listener) => {
			changesPluginListeners.push(listener);
			listener(changesPlugins());
		},
		follow: (shown) => followChanges(shown, openChanges),
		refresh: () => request(() => {}),
		readFile: async ({ path }) => {
			await pass();

			if (failure) return { kind: "failed", failure };

			return { kind: "done", content: changedFiles.get(path) ?? { type: "gone" } };
		},
	};

	/** The session that is open. */
	const followed = signal<string>();

	const goneListeners: ((isGone: (session: string) => boolean) => void)[] = [];

	/** How many prompts joined a queue, which names them. */
	let queuedCount = 0;

	let failure: RequestFailure | undefined;
	let isHeld = false;
	let heldAnswers: (() => void)[] = [];

	const change = (identifier: string, update: (session: Session) => Session) => {
		all.update((sessions) =>
			sessions.map((candidate) => (candidate.identifier === identifier ? update(candidate) : candidate)),
		);
	};

	const changeDetails = (identifier: string, changes: (current: Details) => Partial<Details>) => {
		details.update((current) => {
			const held = current.get(identifier);

			return held ? new Map(current).set(identifier, { ...held, ...changes(held) }) : current;
		});
	};

	const setState = (identifier: string, state: SessionState) =>
		change(identifier, (session) => ({ ...session, state }));

	const stateOf = (identifier: string) => all().find((session) => session.identifier === identifier)?.state;

	/** Whether a session stands under another one, at any level. */
	const isUnder = (identifier: string, parent: string): boolean => {
		const by = all().find((session) => session.identifier === identifier)?.parent;

		return by !== undefined && (by === parent || isUnder(by, parent));
	};

	const queueOf = (identifier: string) => details().get(identifier)?.queue ?? { prompts: [] };

	/** An empty queue is never paused, as in a host. */
	const setQueue = (identifier: string, { prompts, reports = [], paused, wakes }: PromptQueue) =>
		batch(() => {
			const isPaused = prompts.length + reports.length > 0 && paused !== undefined;

			changeDetails(identifier, () => ({ queue: { prompts, reports, paused: isPaused ? paused : undefined, wakes } }));
			change(identifier, (session) => ({
				...session,
				queuePaused: isPaused,
				wokenTooOften: isPaused && paused === "wokenTooOften",
			}));
		});

	/** Takes a prompt out of the queue, adds its message to the transcript and starts its turn, all at the same time. */
	const startPrompt = (identifier: string, { message, content, senders = [] }: QueuedPrompt) =>
		batch(() => {
			const { prompts, reports = [], paused } = queueOf(identifier);
			const isReported = (session: string) =>
				senders.some((sender) => sender.purpose === "report" && sender.session === session);

			setQueue(identifier, {
				prompts: prompts.filter((prompt) => prompt.message !== message),
				reports: reports.filter((session) => !isReported(session)),
				paused,
			});
			changeDetails(identifier, ({ transcript }) => ({
				transcript: [...transcript, { type: "message", identifier: message, role: "user", content, senders }],
			}));
			change(identifier, (session) => ({ ...session, state: "working", ageMinutes: 0 }));
		});

	/** What an agent gets when nothing but reports waits: all of them, as one message. */
	const reportsOf = (reports: readonly string[]): QueuedPrompt => ({
		message: `reports-${(queuedCount += 1)}`,
		content: reports.map((session) => ({
			type: "text",
			text: `Report of the session ${session}.

I am done.`,
		})),
		senders: reports.map((session) => ({ session, purpose: "report" })),
	});

	const endTurn = (identifier: string, turn: Details["turn"] = { stopReason: "turnEnded" }) =>
		batch(() => {
			const { prompts, reports = [], paused } = queueOf(identifier);
			const next = prompts.at(0) ?? (reports.length > 0 ? reportsOf(reports) : undefined);

			changeDetails(identifier, () => ({ turn }));

			if (next && paused === undefined && turn?.stopReason === "turnEnded") return startPrompt(identifier, next);

			setQueue(identifier, { prompts, reports, paused: paused ?? "turnNotFinished" });
			change(identifier, (session) => ({
				...session,
				state: session.settlesAfterTurn ? "settled" : "active",
				settlesAfterTurn: false,
			}));
		});

	/** Why a prompt cannot go to the model that is picked now, as a host says it. */
	const refuse = (identifier: string, { content }: QueuedPrompt): RequestFailure | undefined => {
		const { start } = details().get(identifier) ?? {};
		const models = agents().find((agent) => agent.identifier === start?.agent)?.models ?? [];
		const model = models.find(({ value }) => value === start?.model?.model) ?? models.at(0);
		const hasImages = content.some((block) => block.type === "image");

		return hasImages && !model?.images ? { reason: "imagesNotTaken", agent: start?.agent ?? "" } : undefined;
	};

	/** Does something with a prompt of a queue, unless it left. */
	const requestQueued = async (
		session: string,
		message: string,
		run: (prompt: QueuedPrompt, queue: PromptQueue) => void,
	): Promise<RequestOutcome> => {
		await pass();

		if (failure) return { kind: "failed", failure };

		const queue = queueOf(session);
		const prompt = queue.prompts.find((candidate) => candidate.message === message);

		if (!prompt) return { kind: "failed", failure: { reason: "queuedPromptNotFound", session, message } };

		batch(() => run(prompt, queue));

		return DONE;
	};

	/** Takes time as a host does: the answer never comes in the same turn of the engine. */
	const pass = () => (isHeld ? new Promise<void>((resolve) => heldAnswers.push(resolve)) : Promise.resolve());

	const request = async (run: () => void): Promise<RequestOutcome> => {
		await pass();

		if (failure) return { kind: "failed", failure };

		batch(run);

		return DONE;
	};

	/** Looks for files of a project as a host does, with those that a session changed first. */
	const searchFiles = async (
		project: Pick<Project, "name" | "folder"> | undefined,
		transcript: readonly TranscriptEntry[],
		query: string,
	): Promise<FileSearchOutcome> => {
		await pass();

		if (failure) return { kind: "failed", failure };

		const changed = new Set(
			transcript.flatMap((entry) =>
				entry.type === "diff" ? [entry.path.slice((project?.folder.length ?? 0) + 1)] : [],
			),
		);

		const isFound = createSearch(query.trim());
		const nameOf = (path: string) => path.replace(/\/$/, "").split("/").at(-1) ?? "";
		const rankOf = (path: string) =>
			[!changed.has(path), !isFound(searchable(nameOf(path))), path.split("/").length > 2].reduce(
				(rank, isLater) => rank * 2 + Number(isLater),
				0,
			);

		const found = (data.files?.[project?.name ?? ""] ?? [])
			.filter((path) => isFound(searchable(path)))
			.toSorted((first, second) => rankOf(first) - rankOf(second));

		return {
			kind: "done",
			found: {
				total: found.length,
				reading: false,
				files: found.slice(0, MAXIMUM_FOUND_FILES).map((path) => ({
					path: path.replace(/\/$/, ""),
					kind: path.endsWith("/") ? "folder" : "file",
					mention: `@${path}`,
					changed: changed.has(path),
				})),
			},
		};
	};

	/** Turns the agents of a plugin off or on. The turns of its sessions end with it, once the person agreed to that. */
	const switchAgents = async (plugin: string, enabled: boolean, endsWork: boolean): Promise<RequestOutcome> => {
		const isOfPlugin = (agent: Agent) => agent.plugin === plugin;
		const names = agents().flatMap((agent) => (isOfPlugin(agent) ? [findAgent(agent.identifier)] : []));
		const hasTurn = ({ state }: Session) => state === "working" || state === "waiting";
		const busy = all().filter((session) => names.includes(session.agent) && hasTurn(session));
		const waitingForPerson = busy.filter(({ state }) => state === "waiting").length;

		if (!enabled && !endsWork && busy.length > 0 && !failure) {
			await pass();

			return {
				kind: "failed",
				failure: {
					reason: "sessionsWorking",
					sessions: { working: busy.length - waitingForPerson, waitingForPerson, starting: 0 },
				},
			};
		}

		return request(() => {
			const known = data.agents ?? defaultAgents;

			agents.update((current) =>
				current.map((agent) => {
					const before = known.find(({ identifier }) => identifier === agent.identifier) ?? agent;

					if (!isOfPlugin(agent)) return agent;

					return enabled ? before : { ...agent, state: "pluginOff", hint: undefined, models: undefined };
				}),
			);

			if (enabled) return;

			for (const { identifier } of busy) {
				changeDetails(identifier, () => ({ waiting: [] }));
				endTurn(identifier, { stopReason: "cancelled" });
			}
		});
	};

	const optionsOf = ({ start }: Details): ConfigurationOption[] => {
		const agent = agents().find((candidate) => candidate.identifier === start.agent);
		const model = agent?.models?.find((candidate) => candidate.value === start.model?.model) ?? agent?.models?.at(0);
		const effort = start.model?.effort ?? model?.defaultEffort ?? model?.efforts?.at(0)?.value;
		const mode = start.mode ?? agent?.defaultMode;
		const option = (
			category: "model" | "thinkingLevel" | "mode",
			currentValue: string | undefined,
			choices: ConfigurationOptionChoice[] = [],
		): ConfigurationOption[] =>
			currentValue === undefined || choices.length === 0
				? []
				: [{ identifier: category, category, name: category, control: { type: "select", currentValue, choices } }];

		return [
			...option("model", model?.value, agent?.models),
			...option("thinkingLevel", effort, model?.efforts),
			...option("mode", mode, agent?.modes),
		];
	};

	const choose = (
		start: SessionCreateParameters,
		option: string,
		value: string,
		picked?: string,
	): SessionCreateParameters => {
		if (option === "mode") return { ...start, mode: value };

		const models = agents().find((candidate) => candidate.identifier === start.agent)?.models ?? [];
		const model = start.model?.model ?? models.at(0)?.value ?? "";

		if (option === "thinkingLevel") return { ...start, model: { model, effort: value } };

		// The effort stays when the other model takes it too, unless the person picked one with it.
		const effort =
			picked ?? start.model?.effort ?? models.find((candidate) => candidate.value === model)?.defaultEffort;
		const next = models.find((candidate) => candidate.value === value);
		const keepsEffort = next?.efforts?.some((candidate) => candidate.value === effort) === true;

		return { ...start, model: { model: value, effort: keepsEffort ? effort : undefined } };
	};

	/** Takes what waits away. The turn goes on once nothing does. */
	const close = (session: string, identifier: string, closed?: Ask) => {
		changeDetails(session, (current) => ({
			waiting: current.waiting.filter((waiting) => waiting.identifier !== identifier),
			closed: closed ? [...current.closed, closed] : current.closed,
		}));

		if (details().get(session)?.waiting.length === 0) setState(session, "working");
	};

	const turnOf = (identifier: string, turn: Details["turn"]): CurrentTurn => {
		const state = stateOf(identifier);

		if (state === "waiting") return { state: "waitingForAnswer" };

		return state === "working" ? { state: "running" } : { state: "idle", stopReason: "turnEnded", ...turn };
	};

	/** What a host says of a session to the one that started it. */
	const workOf = ({ identifier, ageMinutes }: Session): StartedWork => {
		const { transcript = [], turn, usage, waiting = [] } = details().get(identifier) ?? {};
		const running = transcript.findLast((entry) => entry.type === "toolCall" && entry.status === "running");
		const { state, stopReason } = turnOf(identifier, turn);

		return {
			activity: running?.type === "toolCall" ? running.title : undefined,
			minutes: ageMinutes,
			cost: usage?.cost,
			waiting,
			lastTurn: state === "idle" ? { startedAt: 0, stopReason } : undefined,
		};
	};

	const changeProject = (identifier: string, changes: Partial<Project>) =>
		request(() => {
			projects.update((current) =>
				current.map((project) => (project.identifier === identifier ? { ...project, ...changes } : project)),
			);

			const look = projects().find((project) => project.identifier === identifier);

			all.update((sessions) =>
				sessions.map((session) =>
					session.projectIdentifier === identifier ? { ...session, project: look?.name, projectLook: look } : session,
				),
			);
		});

	const removeSessions = (isRemoved: (session: Session) => boolean) => {
		const removed = new Set(all().flatMap((session) => (isRemoved(session) ? [session.identifier] : [])));

		all.update((sessions) => sessions.filter(({ identifier }) => !removed.has(identifier)));

		for (const listener of goneListeners) listener((session) => removed.has(session));
	};

	const summarizeAsk = (asked: Ask): AskSummary => {
		if (asked.kind === "question") return "question";

		const [content] = asked.content ?? [];

		return content?.type === "change" || content?.type === "plan" ? content.type : "command";
	};

	return {
		all,
		isLoaded: () => true,
		whenLoaded: (listener) => listener(),
		onGone: (listener) => {
			goneListeners.push(listener);
			listener((session) => stateOf(session) === undefined);
		},
		drafts: data.drafts ?? createMemoryStore(),
		hostName: () => HOST,
		agents,
		areAgentsLoaded: () => true,
		plugins: createSamplePlugins(data.plugins ?? defaultPlugins, request, switchAgents),
		changes,
		projects,
		open: (identifier) => followed.set(identifier),
		opened: (identifier) => {
			const session = details().get(identifier);

			if (!session) return UNOPENED_SESSION;

			const { transcript, turn, waiting, closed, queue, usage = {} } = session;

			return {
				status: "ready",
				transcript,
				turn: turnOf(identifier, turn),
				options: optionsOf(session),
				commands: data.commands?.[session.start.agent] ?? [],
				waiting,
				closed,
				usage,
				queue,
			};
		},
		started: (identifier) => {
			if (identifier !== followed()) return NOTHING_STARTED;

			const direct = all().filter(({ parent, state }) => parent === identifier && state !== "settled");
			const costs = all().flatMap((session) => {
				const { cost } = details().get(session.identifier)?.usage ?? {};

				return cost && isUnder(session.identifier, identifier) ? [cost] : [];
			});

			return {
				work: new Map(direct.map((session) => [session.identifier, workOf(session)])),
				total: addCosts([], costs),
			};
		},
		summarizeSession: async (identifier) => {
			await pass();

			const session = details().get(identifier);

			if (!session) return null;

			const { state, stopReason } = turnOf(identifier, session.turn);

			return {
				turn: state,
				stopReason,
				waiting: session.waiting.map(summarizeAsk),
				queued: session.queue.prompts.length,
			};
		},
		createSession: async (start) => {
			const identifier = crypto.randomUUID();

			const outcome = await request(() => {
				const project = projects().find((candidate) => candidate.identifier === start.project);
				const session: Session = {
					identifier,
					project: project?.name,
					projectIdentifier: project?.identifier,
					projectLook: project,
					folder: project?.folder,
					title: t("newSession.title"),
					host: HOST,
					agent: findAgent(start.agent),
					state: "active",
					ageMinutes: 0,
				};

				all.update((sessions) => [session, ...sessions]);
				details.update((current) =>
					new Map(current).set(identifier, {
						transcript: [],
						start,
						waiting: [],
						closed: [],
						queue: { prompts: [] },
					}),
				);
			});

			return outcome.kind === "done" ? { kind: "done", session: { identifier } } : outcome;
		},
		searchSessionFiles: (identifier, query) => {
			const session = all().find((candidate) => candidate.identifier === identifier);
			const project = projects().find((candidate) => candidate.identifier === session?.projectIdentifier);

			return searchFiles(project, details().get(identifier)?.transcript ?? [], query);
		},
		searchProjectFiles: (identifier, query) =>
			searchFiles(
				projects().find((project) => project.identifier === identifier),
				[],
				query,
			),
		sendPrompt: async (identifier, text, images, comments, mentions) => {
			await pass();

			if (failure) return { kind: "failed", failure };

			const { prompts, reports, paused } = queueOf(identifier);
			const hasTurn = stateOf(identifier) === "working" || stateOf(identifier) === "waiting";

			if (hasTurn && prompts.length >= MAXIMUM_QUEUED_PROMPTS)
				return {
					kind: "failed",
					failure: { reason: "queueFull", session: identifier, maximum: MAXIMUM_QUEUED_PROMPTS },
				};

			batch(() => {
				const count = details().get(identifier)?.transcript.length ?? 0;
				const prompt = {
					message: hasTurn ? `queued-${(queuedCount += 1)}` : String(count + 1),
					content: personContent(text, images.map(describeImage), comments, mentions),
				};

				if (hasTurn) return setQueue(identifier, { prompts: [...prompts, prompt], reports, paused });

				startPrompt(identifier, prompt);

				if (count === 0) change(identifier, (session) => ({ ...session, title: text.split("\n", 1)[0] }));
			});

			return DONE;
		},
		editQueuedPrompt: (session, message, text, images, comments, mentions) =>
			requestQueued(session, message, (prompt, { prompts, ...others }) => {
				const kept = prompt.content.flatMap((block) =>
					block.type === "image" && images.includes(block.image) ? [block] : [],
				);

				const content = personContent(text, kept, comments, mentions);

				setQueue(session, {
					...others,
					prompts: prompts.map((candidate) => (candidate === prompt ? { message, content } : candidate)),
				});
			}),
		removeQueuedPrompt: (session, message) =>
			requestQueued(session, message, (prompt, { prompts, ...others }) =>
				setQueue(session, { ...others, prompts: prompts.filter((candidate) => candidate !== prompt) }),
			),
		moveQueuedPrompt: (session, message, before) =>
			requestQueued(session, message, (prompt, queue) => {
				const others = queue.prompts.filter((candidate) => candidate !== prompt);
				const index = others.findIndex((candidate) => candidate.message === before);

				setQueue(session, { ...queue, prompts: others.toSpliced(index === -1 ? others.length : index, 0, prompt) });
			}),
		sendQueuedPrompt: async (session, message) => {
			const prompt = queueOf(session).prompts.find((candidate) => candidate.message === message);
			const refusal = prompt && refuse(session, prompt);

			if (refusal) return { kind: "failed", failure: refusal };

			return requestQueued(session, message, (next) => {
				changeDetails(session, () => ({ waiting: [], turn: { stopReason: "cancelled" } }));
				startPrompt(session, next);
			});
		},
		continueQueue: async (session) => {
			const { prompts, reports = [] } = queueOf(session);
			const hasTurn = stateOf(session) === "working" || stateOf(session) === "waiting";
			const refusal = hasTurn || prompts.length === 0 ? undefined : refuse(session, prompts[0]);

			if (refusal) return { kind: "failed", failure: refusal };

			return request(() => {
				setQueue(session, { prompts, reports });

				const next = prompts.at(0) ?? (reports.length > 0 ? reportsOf(reports) : undefined);

				if (!hasTurn && next) startPrompt(session, next);
			});
		},
		cancelTurn: (session) =>
			request(() => {
				changeDetails(session, () => ({ waiting: [] }));
				endTurn(session, { stopReason: "cancelled" satisfies StopReason });
			}),
		cancelStarted: (session) =>
			request(() => {
				for (const under of all().filter(({ identifier }) => isUnder(identifier, session))) {
					const hasTurn = under.state === "working" || under.state === "waiting";

					changeDetails(under.identifier, () => ({ waiting: [] }));

					if (hasTurn) endTurn(under.identifier, { stopReason: "cancelled" satisfies StopReason });
				}
			}),
		chooseOption: (session, option, value, effort) =>
			request(() =>
				changeDetails(session, ({ start }) => ({ start: choose(start, option, value, effort ?? undefined) })),
			),
		answerPermission: (session, identifier) => request(() => close(session, identifier)),
		answerQuestion: (session, identifier) => request(() => close(session, identifier)),
		addImage: async (bytes) => {
			await pass();

			const file = URL.createObjectURL(new Blob([bytes], { type: "image/png" }));
			const { width, height } = await Image.getSize(file);

			return keepImage({ file, mediaType: "image/png", width, height });
		},
		addImageFiles: async (files) => {
			await pass();

			return files.map((file): ImageOutcome => {
				const name = decodeURIComponent(file.slice(file.lastIndexOf("/") + 1));

				// An image that shows comes by what shows it, as a host has a file for it.
				const picture = Object.values(pictures).find(
					(candidate) => candidate.name === name || file.startsWith(candidate.file),
				);

				return picture ? keepImage(picture, name) : { kind: "refused", reason: "notImage", name };
			});
		},
		pickImages: async () => ({ kind: "picked", files: data.pickedImages ?? [] }),
		fitImages: async (files) => ({ images: files.flatMap((file) => images.get(file) ?? []), fit: true }),
		forgetImages: () => Promise.resolve(),
		readImage: async (_, image) => {
			await pass();

			if (failure) return { kind: "failed", failure };

			return { kind: "done", file: image };
		},
		copyImage: () => request(() => {}),
		saveImage: () => request(() => {}),
		settleSession: (identifier) =>
			request(() => {
				if (stateOf(identifier) === "active") return setState(identifier, "settled");

				change(identifier, (session) => ({ ...session, settlesAfterTurn: session.state !== "settled" }));
			}),
		bringBackSession: (identifier) =>
			request(() => {
				if (stateOf(identifier) === "settled") return setState(identifier, "active");

				change(identifier, (session) => ({ ...session, settlesAfterTurn: false }));
			}),
		renameProject: (identifier, name) => changeProject(identifier, { name }),
		chooseProjectIcon: (identifier, icon) => changeProject(identifier, { icon: icon ?? undefined }),
		chooseProjectColor: (identifier, color) => changeProject(identifier, { color: color ?? undefined }),
		removeProject: (identifier) =>
			request(() => {
				removeSessions((session) => session.projectIdentifier === identifier);
				projects.update((current) => current.filter((project) => project.identifier !== identifier));
			}),
		refreshAgents: () => request(() => agents.set(data.refreshedAgents ?? agents())),
		newProject: async () => {
			const project = newProjects.shift();

			const outcome = await request(() => {
				// A folder that is a project already gives that one, as the host does.
				if (project && !projects().some(({ identifier }) => identifier === project.identifier))
					projects.update((current) => [...current, project]);
			});

			if (outcome.kind === "failed") return outcome;

			return project && { kind: "done", project };
		},
		endTurn: (identifier, end) => {
			if (stateOf(identifier) === "working") endTurn(identifier, end);
		},
		changeTranscript: (identifier, update) =>
			changeDetails(identifier, ({ transcript }) => ({ transcript: update(transcript) })),
		setUsage: (identifier, usage) => changeDetails(identifier, () => ({ usage })),
		ask: (session, asked) =>
			batch(() => {
				changeDetails(session, ({ waiting }) => ({
					waiting: waiting.some(({ identifier }) => identifier === asked.identifier)
						? waiting.map((held) => (held.identifier === asked.identifier ? asked : held))
						: [...waiting, asked],
				}));

				setState(session, "waiting");
			}),
		setQueue: (identifier, update) => setQueue(identifier, update(queueOf(identifier))),
		removeSession: (removed) => removeSessions(({ identifier }) => identifier === removed),
		answerElsewhere: (session, name) => {
			const [asked] = details().get(session)?.waiting ?? [];

			batch(() => close(session, asked.identifier, { ...asked, status: "answered", answeredBy: { name } }));
		},
		setChanges: (session, told) => {
			toldChanges.set(session, told ?? {});

			for (const listener of changesListeners) listener();
		},
		setChangedFile: (path, content) => void changedFiles.set(path, content),
		setMarks: (session, marks) => change(session, (current) => ({ ...current, marks })),
		setChangesPlugin: (isOn) => {
			isChangesPluginOn = isOn;

			for (const listener of changesPluginListeners) listener(changesPlugins());
		},
		setFailure: (next) => {
			failure = next;
		},
		setHeld: (next) => {
			isHeld = next;

			if (isHeld) return;

			for (const answer of heldAnswers) answer();

			heldAnswers = [];
		},
	};
}

function projectsOf(sessions: Session[]): Project[] {
	const names = new Set(sessions.flatMap(({ project }) => (project === undefined ? [] : [project])));

	return [...names].map((name) => ({
		identifier: name,
		name,
		folder: `/Users/person/Developer/${name}`,
		folderExists: true,
		worktrees: { newWorktree: false },
	}));
}
