import type { OpenHostSession } from "./host-open-session";
import type { Session } from "./session";
import type { SessionSource } from "./source";
import type { ToldSessions } from "./started";
import type { Agent, HostConnection, Session as HostSession, Project, RequestFailure } from "jade-client";

import { cleanup, computed, effect, platform, signal, untracked } from "nsh";
import { Share } from "nsh-extra";
import { FileDialog } from "nsh/desktop";
import { t } from "nsh/i18n";

import { followChanges } from "../changes/follow";
import { applyViewsChanges, marksOf, NO_VIEWS } from "../changes/views";
import { applyChanges } from "../host/changes";
import { createHostLink } from "../host/link";
import { createHostPlugins } from "../plugins/host-source";
import { createHostDrafts } from "./host-drafts";
import { applySessionChanges, UNOPENED_SESSION } from "./host-open-session";
import { keepUnchanged, toSession } from "./host-session";
import { IMAGE_EXTENSIONS } from "./images";
import { applyStartedChanges, NOTHING_STARTED, NOTHING_TOLD, readStarted, withStarted } from "./started";

/** How often the ages of the sessions go on without a change of the host. */
const AGE_INTERVAL_MILLISECONDS = 30_000;

/** A dialog of the system did not open. */
function failWith(cause: unknown): { kind: "failed"; failure: RequestFailure } {
	return {
		kind: "failed",
		failure: { reason: "other", message: cause instanceof Error ? cause.message : String(cause) },
	};
}

/** The sessions of the host of this computer, as they change. */
export function createHostSessions(connection: HostConnection): SessionSource {
	const host = createHostLink(connection);
	const agents = signal<ReadonlyMap<string, Agent>>(new Map());
	const areAgentsLoaded = signal(false);
	const projects = signal<ReadonlyMap<string, Project>>(new Map());
	const sessions = signal<ReadonlyMap<string, HostSession>>(new Map());
	const now = signal(Date.now());

	// The host follows one session at a time.
	const followed = signal<string>();
	const opened = signal<{ identifier: string; session: OpenHostSession }>();

	// A list that loads again after the host restarted keeps what it had, so it was loaded all the same.
	const isLoaded = signal(false);
	const loadedLists = new Set<"projects" | "sessions">();
	const listeners: (() => void)[] = [];

	const markLoaded = (list: "projects" | "sessions") => {
		loadedLists.add(list);

		if (isLoaded() || loadedLists.size < 2) return;

		isLoaded.set(true);

		for (const listener of listeners.splice(0)) listener();
	};

	connection.onAgents((changes) => {
		agents.update((current) => applyChanges(current, changes));

		if (changes.status === "ready") areAgentsLoaded.set(true);
	});

	connection.onProjects((changes) => {
		projects.update((current) => applyChanges(current, changes));

		if (changes.status === "ready") markLoaded("projects");
	});

	const goneListeners: ((isGone: (session: string) => boolean) => void)[] = [];

	/** What left the list since the host said last that it is whole. The first time, that is all that the list does not have. */
	let removed: Set<string> | undefined;

	const tellGone = () => {
		const [left, there] = [removed, untracked(sessions)];

		removed = new Set();

		// The host forgot nothing since then.
		if (left?.size === 0) return;

		for (const listener of goneListeners)
			listener((session) => !there.has(session) && (left === undefined || left.has(session)));
	};

	connection.onSessions((changes) => {
		sessions.update((current) => applyChanges(current, changes));
		now.set(Date.now());

		for (const session of changes.removed) removed?.add(session);

		if (changes.status !== "ready") return;

		markLoaded("sessions");
		tellGone();
	});

	const views = signal(NO_VIEWS);
	const viewListeners: ((plugins: readonly string[]) => void)[] = [];

	connection.onViews((changes) => {
		views.update((current) => applyViewsChanges(current, changes));

		if (!changes.views) return;

		for (const listener of viewListeners) listener(untracked(views).plugins);
	});

	const timer = setInterval(() => now.set(Date.now()), AGE_INTERVAL_MILLISECONDS);
	cleanup(() => clearInterval(timer));

	const all = computed((previous: Session[] = []) => {
		const told = views();
		const context = {
			projects: projects(),
			isConnected: host.state().kind === "connected",
			host: t("host.local"),
			untitled: t("newSession.title"),
			marksOf: (session: string) => marksOf(told, session),
			now: now(),
		};

		// A session without the name of its project says less than none.
		const next = isLoaded() ? [...sessions().values()].map((session) => toSession(session, context)) : [];

		return keepUnchanged(previous, next);
	});

	// NSH ends what follows a host with the effect that began it, so this one alone does it, whoever opens a session.
	effect(() => {
		const identifier = followed();

		if (identifier === undefined) return undefined;

		return connection.openSession(identifier, (changes) => {
			opened.update((current) => ({
				identifier,
				session: applySessionChanges(current?.identifier === identifier ? current.session : UNOPENED_SESSION, changes),
			}));
		});
	});

	/** What the host told of the sessions that the open one started. */
	const told = signal<{ identifier?: string; sessions: ToldSessions }>({ sessions: NOTHING_TOLD });
	const started = computed(() => readStarted(told().sessions, now()));

	// As above.
	effect(() => {
		const identifier = followed();

		if (identifier === undefined) return undefined;

		return connection.openStarted(identifier, (changes) => {
			told.update((current) => ({
				identifier,
				sessions: applyStartedChanges(current.identifier === identifier ? current.sessions : NOTHING_TOLD, changes),
			}));
		});
	});

	return {
		all,
		isLoaded,
		whenLoaded: (listener) => {
			if (isLoaded()) return listener();

			listeners.push(listener);
		},
		onGone: (listener) => {
			goneListeners.push(listener);

			// The host can bring its list before the window is there.
			if (removed) listener((session) => !untracked(sessions).has(session));
		},
		drafts: createHostDrafts(connection),
		hostName: () => t("host.local"),
		agents: () => [...agents().values()],
		areAgentsLoaded,
		plugins: createHostPlugins(connection, host),
		projects: () => [...projects().values()],
		changes: {
			onPlugins: (listener) => {
				viewListeners.push(listener);
				listener(untracked(views).plugins);
			},
			follow: (shown) => followChanges(shown, (changes, listener) => connection.openChanges(changes, listener)),
			refresh: (changes) => connection.refreshChanges(changes),
			readFile: (file) => connection.readChangedFile(file),
		},
		open: (identifier) => followed.set(identifier),
		opened: (identifier) => {
			const current = opened();

			return current?.identifier === identifier ? current.session : UNOPENED_SESSION;
		},
		started: (identifier) => (told().identifier === identifier ? started() : NOTHING_STARTED),
		summarizeSession: (session) => connection.summarizeSession(session),
		createSession: (start) => connection.createSession(start),
		sendPrompt: (session, text, images, comments) => connection.sendPrompt(session, text, images, comments),
		cancelTurn: (session) => connection.cancelTurn(session),
		cancelStarted: (session) => connection.cancelStarted(session),
		editQueuedPrompt: (session, prompt, text, images, comments) =>
			connection.editQueuedPrompt(session, prompt, text, images, comments),
		removeQueuedPrompt: (session, prompt) => connection.removeQueuedPrompt(session, prompt),
		moveQueuedPrompt: (session, prompt, before) => connection.moveQueuedPrompt(session, prompt, before),
		sendQueuedPrompt: (session, prompt) => connection.sendQueuedPrompt(session, prompt),
		continueQueue: (session) => connection.continueQueue(session),
		chooseOption: (session, option, value, effort) => connection.chooseOption(session, option, value, effort),
		answerPermission: (session, request, option) => connection.answerPermission(session, request, option),
		answerQuestion: (session, question, answer) => connection.answerQuestion(session, question, answer),
		settleSession: (session) => connection.settleSession(session),
		deleteSession: async (session, agreed) => {
			const outcome = await connection.deleteSession(session, agreed);

			if (outcome.kind === "done") {
				const gone = withStarted(untracked(all), session);

				// The list of the host says it too, in a moment, and what the person sees next must not count on them.
				sessions.update((current) => new Map([...current].filter(([identifier]) => !gone.has(identifier))));
			}

			return outcome;
		},
		bringBackSession: (session) => connection.bringBackSession(session),
		renameProject: (project, name) => connection.renameProject(project, name),
		chooseProjectIcon: (project, icon) => connection.chooseProjectIcon(project, icon),
		chooseProjectColor: (project, color) => connection.chooseProjectColor(project, color),
		removeProject: (project) => connection.removeProject(project),
		refreshAgents: () => connection.refreshAgents(),
		addImage: (bytes) => connection.addImage(bytes),
		addImageFiles: (urls) => connection.addImageFiles(urls),
		pickImages: async () => {
			try {
				const files = await FileDialog.openFiles({
					buttonLabel: t("images.pick"),
					filters: [{ name: t("images.files"), extensions: IMAGE_EXTENSIONS }],
				});

				return { kind: "picked", files };
			} catch (error) {
				return failWith(error);
			}
		},
		fitImages: (images, mediaTypes) => connection.fitImages(images, mediaTypes),
		forgetImages: (images) => connection.forgetImages(images),
		readImage: (session, image) => connection.readImage(session, image),
		copyImage: (image) => connection.copyImage(image),
		saveImage: async (image, name) => {
			try {
				// A phone has no place of its own for a file, so its system offers the photos, the files and other applications.
				if (!platform.desktop) {
					await Share.show({ title: name, files: [image] });

					return { kind: "done" };
				}

				const destination = await FileDialog.saveFile({ fileName: name + image.slice(image.lastIndexOf(".")) });

				return destination === null ? { kind: "done" } : await connection.saveImage(image, destination);
			} catch (error) {
				return failWith(error);
			}
		},
		newProject: async () => {
			try {
				const folder = await FileDialog.openFolder({ buttonLabel: t("projectPicker.add") });

				return folder === null ? undefined : await connection.addProject(folder);
			} catch (error) {
				return failWith(error);
			}
		},
		host,
	};
}
