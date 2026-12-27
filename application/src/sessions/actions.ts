import type { SentComment } from "../changes/comment-message";
import type { LineComment } from "../changes/comments";
import type { Navigation } from "../navigation/state";
import type { SlowPick } from "./choices";
import type { Drafts } from "./drafts";
import type { Failure } from "./failures";
import type { DraftImage } from "./images";
import type { Settling } from "./session";
import type { Sessions } from "./state";
import type { Project, RequestFailure, SessionCreateParameters } from "jade-client";
import type { Accessor } from "nsh";

import { batch, computed, signal } from "nsh";

import { writeComments } from "../changes/comment-message";
import { toSent } from "../changes/comments";
import { deleteSession } from "./deletion";
import { withStarted } from "./started";

/** What the person asks of the sessions, and what is on its way. */
export type SessionActions = {
	/** What did not happen last, until the person closes it or asks for something else, for what is open now. */
	failure: Accessor<Failure | undefined>;
	closeFailure: () => void;

	/**
	 * Starts a new session with its first message. Its text stays until the host took it, and the person can open another
	 * session meanwhile.
	 */
	start: (newSession: string, settings: SessionCreateParameters, text: string) => Promise<void>;

	/** Whether that new session starts now. */
	isStarting: (newSession: string) => boolean;

	/** The sessions that new ones become, each from when the host has it until it has the first message. */
	becoming: Accessor<ReadonlySet<string>>;

	/** Sends the draft of a session. It stays until the host took it, with what the person wrote after it. */
	send: (session: string, text: string) => Promise<void>;

	/** Whether a message of a session is on its way to the host. */
	isSending: (session: string) => boolean;

	/** Sends a text that is not the draft of a session, and says whether the host took it. */
	sendAnother: (session: string, text: string) => Promise<boolean>;

	/** Gives a prompt of the queue that text, those of its images and its comments. It says whether the host did it. */
	changeQueued: (
		session: string,
		prompt: string,
		text: string,
		images: readonly string[],
		comments: readonly SentComment[],
	) => Promise<boolean>;

	/** Takes a prompt out of the queue, and says whether the host did it. */
	removeQueued: (session: string, prompt: string) => Promise<boolean>;

	/** Moves a prompt of the queue before another one, or to its end. It says whether the host did it. */
	moveQueued: (session: string, prompt: string, before: string | undefined) => Promise<boolean>;

	/** Sends a prompt of the queue now. The turn that runs ends for it. */
	sendQueued: (session: string, prompt: string) => Promise<void>;

	/** The prompt that the person sent so, until its turn starts. */
	sendingQueued: (session: string) => string | undefined;

	/** Lets a queue go on that is paused. */
	continueQueue: (session: string) => Promise<void>;

	/** Ends the turn of a session, which runs also while it waits for the person. Without one there is nothing to end. */
	stopOf: (session: string) => (() => void) | undefined;

	/** Ends the turn of every session under this one, at any level, and its own one when that runs. */
	stopAll: (session: string) => Promise<void>;

	/** Gives an option of a session another value, and with a model the effort that it takes. */
	chooseOption: (session: string, option: string, value: string, effort?: string) => Promise<void>;

	/** What the person picked last in a session, while its agent takes longer than a moment for it. */
	slowPickOf: (session: string) => SlowPick | undefined;
	changeSettling: (session: string, settling: Settling) => Promise<void>;

	/** Deletes a session with all under it, after a question. It says whether they are gone. */
	deleteSession: (session: string) => Promise<boolean>;

	/** Whether the person deletes a session here now, or one that it is under. */
	isDeleting: (session: string) => boolean;

	/** Lets the person pick the files of images, and gives those. */
	pickImages: () => Promise<readonly string[]>;

	/** Puts an image that shows on the clipboard, by its file. */
	copyImage: (image: string) => Promise<void>;

	/** Lets the person save an image that shows. `name` is what the dialog suggests. */
	saveImage: (image: string, name: string) => Promise<void>;

	/** Turns the plugin of a session on again, so that the person can go on with it. */
	turnOnPlugin: (plugin: string) => Promise<void>;
	isTurningOn: (plugin: string) => boolean;

	/** Has the host look for the agents again, after the person installed one or signed in to one. */
	refreshAgents: () => Promise<void>;
	isRefreshingAgents: Accessor<boolean>;

	/** Gives the project that the person added, if they did. */
	createProject: () => Promise<Project | undefined>;
};

/** How long the agent can take for a pick before the person sees that it is on its way. A quick one would only flicker. */
const SLOW_PICK_MILLISECONDS = 400;

/** What came of a request, whatever it gives when it was done. */
type Outcome = { kind: "done" } | { kind: "failed"; failure: RequestFailure };

/**
 * The one place that asks the source of the sessions for something, other than an answer to an agent. It calls `onStart`
 * as a new session becomes one of the host, whether it is open or not.
 */
export function createActions(
	sessions: Sessions,
	drafts: Drafts,
	navigation: Navigation,
	onStart: (newSession: string, session: string) => void = () => {},
): SessionActions {
	/** One about a session shows only while that is open. */
	const failure = signal<Failure & { session?: string }>();
	const sendingTo = signal<ReadonlySet<string>>(new Set());

	/** By the session, what of its queue the person sent now. */
	const sentNow = signal<ReadonlyMap<string, string>>(new Map());

	/** By the session, what the person picked and the agent takes its time for. */
	const slowPicks = signal<ReadonlyMap<string, SlowPick>>(new Map());

	/** The new sessions that start now, each with the session that it becomes, once the host has that. */
	const startings = signal<ReadonlyMap<string, string | undefined>>(new Map());
	const becoming = computed(() => new Set([...startings().values()].filter((session) => session !== undefined)));
	const isRefreshingAgents = signal(false);

	/** The sessions that the person is about to delete, or that go now. */
	const deleting = signal<ReadonlySet<string>>(new Set());

	/** The plugins that the host turns on now. */
	const turningOn = signal<ReadonlySet<string>>(new Set());

	const openIdentifier = () => navigation.newSession() ?? navigation.session();

	const setSlowPick = (session: string, pick: SlowPick | undefined) =>
		slowPicks.update((current) => {
			const others = [...current].filter(([identifier]) => identifier !== session);

			return new Map(pick ? [...others, [session, pick]] : others);
		});

	/** Keeps why something did not happen, if it did not. */
	const tell = (action: Failure["action"], outcome: Outcome | undefined, session?: string) => {
		if (outcome?.kind === "failed") failure.set({ action, reason: outcome.failure, session });
	};

	const endStart = (newSession: string) =>
		startings.update((current) => new Map([...current].filter(([starting]) => starting !== newSession)));

	const start = async (newSession: string, settings: SessionCreateParameters, text: string) => {
		if (startings().has(newSession)) return;

		const draft = drafts.read(newSession);
		const isInFront = () => navigation.newSession() === newSession;

		failure.set(undefined);
		startings.update((current) => new Map(current).set(newSession, undefined));

		const created = await sessions.createSession(settings);

		if (created.kind === "failed") {
			endStart(newSession);
			tell("start", created, newSession);

			return;
		}

		const { identifier } = created.session;
		const images = drafts.readImages(newSession);

		sessions.starting.remember(settings);
		startings.update((current) => new Map(current).set(newSession, identifier));

		// Its transcript is then there when the composer goes down to it.
		if (isInFront()) sessions.open(identifier);

		const sent = await sessions.sendPrompt(identifier, text, filesOf(images), []);

		batch(() => {
			const prompt = drafts.read(newSession);

			tell("send", sent, identifier);
			drafts.write(identifier, sent.kind === "done" ? restOf(prompt, draft) : prompt);
			drafts.writeImages(identifier, drafts.readImages(newSession));

			// The session has them now.
			drafts.writeImages(newSession, []);

			if (sent.kind === "done") forget(identifier, images);

			onStart(newSession, identifier);

			if (isInFront()) navigation.startSession(identifier, newSession);

			drafts.remove(newSession);
			endStart(newSession);
		});
	};

	/** Takes images out of a draft that the host has now. The person may have added others meanwhile. */
	const forget = (session: string, images: readonly DraftImage[]) => {
		if (images.length === 0) return;

		const files = filesOf(images);

		drafts.writeImages(
			session,
			drafts.readImages(session).filter(({ file }) => !files.includes(file)),
		);

		void sessions.forgetImages(files);
	};

	const beginSending = (session: string) => {
		failure.set(undefined);
		sendingTo.update((current) => new Set(current).add(session));
	};

	const endSending = (session: string) =>
		sendingTo.update((current) => new Set([...current].filter((other) => other !== session)));

	/** Takes comments out of a draft that the host has now. One that the person changed meanwhile stays. */
	const forgetComments = (session: string, sent: readonly LineComment[]) => {
		if (sent.length > 0)
			drafts.writeComments(
				session,
				drafts.readComments(session).filter((comment) => !sent.includes(comment)),
			);
	};

	const send = async (session: string, text: string) => {
		const draft = drafts.read(session);
		const images = drafts.readImages(session);
		const comments = drafts.readComments(session);

		beginSending(session);

		const notes = writeComments(toSent(comments, sessions.find(session)?.folder));
		const outcome = await sessions.sendPrompt(session, text, filesOf(images), notes);

		batch(() => {
			endSending(session);
			tell("send", outcome, session);

			if (outcome.kind === "failed") return;

			drafts.write(session, restOf(drafts.read(session), draft));
			forget(session, images);
			forgetComments(session, comments);
		});
	};

	/** Whether a turn runs. The list says it before the session itself is there. */
	const hasTurn = (session: string) => {
		const { turn } = sessions.opened(session);

		if (turn) return turn.state === "running" || turn.state === "waitingForAnswer";

		const state = sessions.find(session)?.state;

		return state === "working" || state === "waiting";
	};

	const forgetSentNow = (session: string) =>
		sentNow.update((current) => new Map([...current].filter(([other]) => other !== session)));

	const stop = async (session: string) => {
		failure.set(undefined);

		// It also takes back what was to go after the turn.
		forgetSentNow(session);
		tell("stop", await sessions.cancelTurn(session), session);
	};

	/** Whether the transcript of a session has the message of a prompt, so that the agent has it too. */
	const isSent = (session: string, prompt: string) =>
		sessions.opened(session).transcript.some((entry) => entry.type === "message" && entry.identifier === prompt);

	/**
	 * Tells what the host did not do with a prompt of the queue. One that left the queue meanwhile is gone from the screen too,
	 * and there is nothing to tell but that it was too late to take it from the agent.
	 */
	const tellQueued = (action: Failure["action"], outcome: Outcome, session: string, prompt: string) => {
		const isGone = outcome.kind === "failed" && outcome.failure.reason === "queuedPromptNotFound";

		if (!isGone || (action === "removeQueued" && isSent(session, prompt))) tell(action, outcome, session);
	};

	return {
		failure: () => {
			const last = failure();

			return last?.session === undefined || last.session === openIdentifier() ? last : undefined;
		},
		closeFailure: () => failure.set(undefined),
		start,
		isStarting: (newSession) => startings().has(newSession),
		becoming,
		send,
		isSending: (session) => sendingTo().has(session),
		sendAnother: async (session, text) => {
			beginSending(session);

			const outcome = await sessions.sendPrompt(session, text, [], []);

			batch(() => {
				endSending(session);
				tell("send", outcome, session);
			});

			return outcome.kind === "done";
		},
		changeQueued: async (session, prompt, text, images, comments) => {
			failure.set(undefined);

			const outcome = await sessions.editQueuedPrompt(session, prompt, text, [...images], writeComments(comments));

			tellQueued("changeQueued", outcome, session, prompt);

			return outcome.kind === "done";
		},
		removeQueued: async (session, prompt) => {
			failure.set(undefined);

			const outcome = await sessions.removeQueuedPrompt(session, prompt);

			tellQueued("removeQueued", outcome, session, prompt);

			return outcome.kind === "done";
		},
		moveQueued: async (session, prompt, before) => {
			failure.set(undefined);

			const outcome = await sessions.moveQueuedPrompt(session, prompt, before);

			tellQueued("moveQueued", outcome, session, prompt);

			return outcome.kind === "done";
		},
		sendQueued: async (session, prompt) => {
			failure.set(undefined);
			sentNow.update((current) => new Map(current).set(session, prompt));

			const outcome = await sessions.sendQueuedPrompt(session, prompt);

			if (outcome.kind === "failed") forgetSentNow(session);

			tellQueued("sendQueued", outcome, session, prompt);
		},
		sendingQueued: (session) => {
			const prompt = sentNow().get(session);

			return sessions.opened(session).queue.prompts.some(({ message }) => message === prompt) ? prompt : undefined;
		},
		continueQueue: async (session) => {
			failure.set(undefined);
			tell("continueQueue", await sessions.continueQueue(session), session);
		},
		stopOf: (session) => (hasTurn(session) ? () => void stop(session) : undefined),
		stopAll: async (session) => {
			failure.set(undefined);
			forgetSentNow(session);

			// Its own turn could start others until it ends, so it goes first.
			if (hasTurn(session)) tell("stop", await sessions.cancelTurn(session), session);

			tell("stop", await sessions.cancelStarted(session), session);
		},
		chooseOption: async (session, option, value, effort) => {
			const chosen = sessions.opened(session).options.find(({ identifier }) => identifier === option);

			failure.set(undefined);

			const pick: SlowPick = { option, value, effort };
			const timer = setTimeout(() => setSlowPick(session, pick), SLOW_PICK_MILLISECONDS);
			const outcome = await sessions.chooseOption(session, option, value, effort);

			clearTimeout(timer);

			// A later pick has its own time.
			if (slowPicks().get(session) === pick) setSlowPick(session, undefined);

			// The message stays after the list closed, so it says what did not change.
			if (outcome.kind === "failed")
				failure.set({ action: "option", option: chosen?.category, reason: outcome.failure, session });
		},
		slowPickOf: (session) => slowPicks().get(session),
		changeSettling: async (session, settling) => {
			failure.set(undefined);
			tell(
				settling,
				await (settling === "settle" ? sessions.settleSession(session) : sessions.bringBackSession(session)),
			);
		},
		deleteSession: async (identifier) => {
			const session = sessions.find(identifier);

			// Another press while the question shows would ask again.
			if (!session || deleting().has(identifier)) return false;

			const family = withStarted(sessions.all(), identifier);

			failure.set(undefined);
			deleting.update((current) => new Set([...current, ...family]));

			const outcome = await deleteSession(sessions, session, drafts.has);

			batch(() => {
				deleting.update((current) => new Set([...current].filter((other) => !family.has(other))));

				if (outcome.kind === "failed") tell("delete", outcome);
			});

			return outcome.kind === "done";
		},
		isDeleting: (session) => deleting().has(session),
		pickImages: async () => {
			failure.set(undefined);

			const picked = await sessions.pickImages();

			if (picked.kind === "picked") return picked.files;

			tell("pickImages", picked);

			return [];
		},
		copyImage: async (image) => {
			failure.set(undefined);
			tell("copyImage", await sessions.copyImage(image));
		},
		saveImage: async (image, name) => {
			failure.set(undefined);
			tell("saveImage", await sessions.saveImage(image, name));
		},
		turnOnPlugin: async (plugin) => {
			if (turningOn().has(plugin)) return;

			failure.set(undefined);
			turningOn.update((current) => new Set(current).add(plugin));

			const outcome = await sessions.plugins.switchPlugin(plugin, true, false);

			batch(() => {
				turningOn.update((current) => new Set([...current].filter((other) => other !== plugin)));
				tell("turnOn", outcome);
			});
		},
		isTurningOn: (plugin) => turningOn().has(plugin),
		refreshAgents: async () => {
			if (isRefreshingAgents()) return;

			failure.set(undefined);
			isRefreshingAgents.set(true);

			const outcome = await sessions.refreshAgents();

			batch(() => {
				isRefreshingAgents.set(false);
				tell("refresh", outcome);
			});
		},
		isRefreshingAgents,
		createProject: async () => {
			failure.set(undefined);

			const outcome = await sessions.newProject();

			tell("project", outcome);

			return outcome?.kind === "done" ? outcome.project : undefined;
		},
	};
}

function filesOf(images: readonly DraftImage[]): string[] {
	return images.map(({ file }) => file);
}

/** What the person wrote after a draft that is on its way. When they changed the draft itself, all of it stays. */
function restOf(text: string, sent: string): string {
	return text.startsWith(sent) ? text.slice(sent.length) : text;
}
