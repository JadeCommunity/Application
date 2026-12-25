import type { Navigation } from "../navigation/state";
import type { Drafts } from "./drafts";
import type { Failure } from "./failures";
import type { DraftImage } from "./images";
import type { Settling } from "./session";
import type { Sessions } from "./state";
import type { HostNewSession, HostProject, RequestFailure } from "jade-client";
import type { Accessor } from "nsh";

import { batch, signal } from "nsh";

/** What the person asks of the sessions, and what is on its way. */
export type SessionActions = {
	/** What did not happen last, until the person closes it or asks for something else, for what is open now. */
	failure: Accessor<Failure | undefined>;
	closeFailure: () => void;

	/**
	 * Starts the new session with its first message. Its text stays until the host took it, and the person can open
	 * another session meanwhile.
	 */
	start: (settings: HostNewSession, text: string) => Promise<void>;

	/** Whether that new session starts now. */
	isStarting: (newSession: string) => boolean;

	/** The session that it becomes, from when the host has it until it has the first message. */
	becomes: Accessor<string | undefined>;

	/** Sends the draft of a session. It stays until the host took it, with what the person wrote after it. */
	send: (session: string, text: string) => Promise<void>;

	/** Whether a message of a session is on its way to the host. */
	isSending: (session: string) => boolean;

	/** Ends the turn of a session, which runs also while it waits for the person. Without one there is nothing to end. */
	stopOf: (session: string) => (() => void) | undefined;

	chooseOption: (session: string, option: string, value: string) => Promise<void>;
	changeSettling: (session: string, settling: Settling) => Promise<void>;

	/** Lets the person pick the files of images, and gives those. */
	pickImages: () => Promise<readonly string[]>;

	/** Puts an image that shows on the clipboard, by its file. */
	copyImage: (image: string) => Promise<void>;

	/** Lets the person save an image that shows. `name` is what the dialog suggests. */
	saveImage: (image: string, name: string) => Promise<void>;

	/** Has the host look for the agents again, after the person installed one or signed in to one. */
	refreshAgents: () => Promise<void>;
	isRefreshingAgents: Accessor<boolean>;

	/** Gives the project that the person added, if they did. */
	createProject: () => Promise<HostProject | undefined>;
};

/** What came of a request, whatever it gives when it was done. */
type Outcome = { kind: "done" } | { kind: "failed"; failure: RequestFailure };

/** The one place that asks the source of the sessions for something, other than an answer to an agent. */
export function createActions(sessions: Sessions, drafts: Drafts, navigation: Navigation): SessionActions {
	/** One about a session shows only while that is open. */
	const failure = signal<Failure & { session?: string }>();
	const sendingTo = signal<ReadonlySet<string>>(new Set());
	const startingFrom = signal<string>();
	const becomes = signal<string>();
	const isRefreshingAgents = signal(false);

	const openIdentifier = () => (navigation.newSession() ? drafts.newSession()?.identifier : navigation.session());

	/** Keeps why something did not happen, if it did not. */
	const tell = (action: Failure["action"], outcome: Outcome | undefined, session?: string) => {
		if (outcome?.kind === "failed") failure.set({ action, reason: outcome.failure, session });
	};

	const start = async (settings: HostNewSession, text: string) => {
		const draft = drafts.newSession();

		if (!draft || startingFrom() !== undefined) return;

		const isKept = () => drafts.newSession()?.identifier === draft.identifier;
		const isInFront = () => navigation.newSession() && isKept();

		failure.set(undefined);
		startingFrom.set(draft.identifier);

		const created = await sessions.createSession(settings);

		if (created.kind === "failed") {
			startingFrom.set(undefined);
			tell("start", created, draft.identifier);

			return;
		}

		const { identifier } = created.session;
		const images = drafts.readImages(draft.identifier);

		sessions.starting.remember(settings);
		becomes.set(identifier);

		// Its transcript is then there when the composer goes down to it.
		if (isInFront()) sessions.open(identifier);

		const sent = await sessions.sendPrompt(identifier, text, filesOf(images));

		batch(() => {
			const prompt = isKept() ? (drafts.newSession()?.prompt ?? "") : draft.prompt;

			tell("send", sent, identifier);
			drafts.write(identifier, sent.kind === "done" ? restOf(prompt, draft.prompt) : prompt);
			drafts.writeImages(identifier, drafts.readImages(draft.identifier));
			drafts.writeImages(draft.identifier, []);

			if (sent.kind === "done") forget(identifier, images);

			if (isInFront()) navigation.startSession(identifier, draft.identifier);

			if (isKept()) drafts.newSession.set(undefined);

			startingFrom.set(undefined);
			becomes.set(undefined);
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

	const send = async (session: string, text: string) => {
		const draft = drafts.read(session);
		const images = drafts.readImages(session);

		failure.set(undefined);
		sendingTo.update((current) => new Set(current).add(session));

		const outcome = await sessions.sendPrompt(session, text, filesOf(images));

		batch(() => {
			sendingTo.update((current) => new Set([...current].filter((other) => other !== session)));
			tell("send", outcome, session);

			if (outcome.kind === "failed") return;

			drafts.write(session, restOf(drafts.read(session), draft));
			forget(session, images);
		});
	};

	/** Whether a turn runs. The list says it before the session itself is there. */
	const hasTurn = (session: string) => {
		const { turn } = sessions.opened(session);

		if (turn) return turn.state === "running" || turn.state === "waitingForAnswer";

		const state = sessions.find(session)?.state;

		return state === "working" || state === "waiting";
	};

	const stop = async (session: string) => {
		failure.set(undefined);
		tell("stop", await sessions.cancelTurn(session), session);
	};

	return {
		failure: () => {
			const last = failure();

			return last?.session === undefined || last.session === openIdentifier() ? last : undefined;
		},
		closeFailure: () => failure.set(undefined),
		start,
		isStarting: (newSession) => startingFrom() === newSession,
		becomes,
		send,
		isSending: (session) => sendingTo().has(session),
		stopOf: (session) => (hasTurn(session) ? () => void stop(session) : undefined),
		chooseOption: async (session, option, value) => {
			const chosen = sessions.opened(session).options.find(({ identifier }) => identifier === option);

			failure.set(undefined);

			const outcome = await sessions.chooseOption(session, option, value);

			// The message stays after the list closed, so it says what did not change.
			if (outcome.kind === "failed")
				failure.set({ action: "option", option: chosen?.category, reason: outcome.failure, session });
		},
		changeSettling: async (session, settling) => {
			failure.set(undefined);
			tell(
				settling,
				await (settling === "settle" ? sessions.settleSession(session) : sessions.bringBackSession(session)),
			);
		},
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
