import type { SentComment } from "../changes/comment-message";
import type { SessionActions } from "./actions";
import type { ImagesTaken } from "./choices";
import type { Drafts, EditDraft } from "./drafts";
import type { OpenHostSession } from "./host-open-session";
import type { ComposerImages, DraftImages } from "./images";
import type { Mention } from "./mentions";
import type { ShownImage } from "./shown-images";
import type { SessionSource } from "./source";
import type { ContentBlock, QueuedPrompt, QueuePause } from "jade-client";
import type { Accessor } from "nsh";

import { batch, computed, effect, signal, untracked } from "nsh";

import { splitComments } from "../changes/comment-message";
import { fromSent } from "../changes/comments";
import { isWritten } from "./drafts";
import { readFromSession } from "./from-session";
import { findProblem } from "./images";
import { findMentions, fromPrompt, nameMention, toPrompt } from "./mentions";
import { showMessageImage } from "./shown-images";
import { messageKey, textOf } from "./transcript";

/** A prompt that waits, as its row shows it. */
export type WaitingPrompt = {
	/** The message that it becomes. */
	identifier: string;

	/** It is empty in a prompt that has only images or comments. */
	text: string;

	/** The files that the text names. */
	mentions: readonly Mention[];

	images: readonly ShownImage[];

	/** The comments on lines that go with it. */
	comments: readonly SentComment[];

	/** The row of the transcript that its text becomes, or what else it has when it has no text. */
	row: string;

	/** The session that wrote it, when no person did. Nobody else changes its words, or takes them for their own. */
	writer?: string;
};

/** A prompt of the queue that the person changes in the composer. What they wrote there before waits meanwhile. */
export type PromptEdit = {
	/** The prompt that changes. */
	identifier: string;

	text: string;
	write: (text: string) => void;

	/** The files that the text can name. */
	mentions: readonly Mention[];
	writeMentions: (mentions: readonly Mention[]) => void;

	/** Those that it keeps. */
	images: ComposerImages;

	/** Its comments, which stay as they are. */
	comments: readonly SentComment[];

	/**
	 * Why it cannot change any more. The agent has it, or somebody removed it. The text stays, and the person can send it as
	 * another message.
	 */
	ending?: "sent" | "removed";

	/**
	 * Whether the host has said if the prompt still waits. Before that nothing can be saved, because the text could go as
	 * another message beside the prompt.
	 */
	isKnown: boolean;

	/** The change is on its way to the host. */
	isSaving: boolean;

	/** Changes the prompt, or sends the text as another one when the prompt left the queue. */
	save: () => void;

	/** Goes back to what the person wrote before. It asks first when that loses something. */
	cancel: () => Promise<void>;
};

/** What waits for the turn of a session to end, with what the person does about it. */
export type SessionQueue = {
	/** In the order they run. */
	prompts: readonly WaitingPrompt[];

	/** The sessions whose reports wait. The agent gets them after the prompts, all at once. */
	reports: readonly string[];

	/** Why they wait for the person, and not for the turn alone. */
	paused?: QueuePause;

	/** How many times in a row other sessions woke the agent, when that is why. */
	wakes?: number;

	/** The prompt that goes as soon as the turn that it cancelled ended. */
	sending?: string;

	edit?: PromptEdit;

	/** Whether the agent has a prompt that is no longer here. Otherwise somebody removed it. */
	isSent: (prompt: string) => boolean;

	/** Brings a prompt into the composer. Another change that is there goes first, after a question. */
	change: (prompt: string) => Promise<void>;

	/** Takes a prompt out of the queue, and says whether the host did it. */
	remove: (prompt: string) => Promise<boolean>;

	/**
	 * Puts a prompt that was removed into the composer, after what is there. The host has no place for it: one that comes
	 * while no turn runs would go at once. It says whether the person let go of a change that was there.
	 */
	restore: (prompt: WaitingPrompt) => Promise<boolean>;

	sendNow: (prompt: string) => Promise<void>;

	/** Moves a prompt before another one, or to the end, and says whether the host did it. */
	move: (prompt: string, before: string | undefined) => Promise<boolean>;

	goOn: () => Promise<void>;
};

type QueueOptions = {
	source: Pick<SessionSource, "opened" | "readImage">;
	drafts: Drafts;

	/** The images of the draft of the session, which the prompt that is put back brings its own to. */
	images: Accessor<Pick<DraftImages, "addAgain">>;

	actions: Pick<
		SessionActions,
		| "changeQueued"
		| "removeQueued"
		| "moveQueued"
		| "sendQueued"
		| "sendingQueued"
		| "continueQueue"
		| "sendAnother"
		| "isSending"
	>;

	/** The folder of the session, which the paths of comments are from. */
	folder: Accessor<string | undefined>;

	/** Asks before a change that the person wrote is lost. */
	confirmDiscard: () => Promise<boolean>;
};

/** The text of a message, its images and its comments. The person writes one text, after its images. */
function readContent(content: readonly ContentBlock[]) {
	const { own, comments } = splitComments(content);
	const texts = own.filter((block) => isWritten(textOf(block)));
	const [only] = texts;

	// A client can send several texts, and only one from here has mentions.
	const { text, mentions } =
		texts.length === 1 && only.type === "text"
			? fromPrompt(only.text, only.mentions)
			: fromPrompt(texts.map(textOf).join("\n\n"));

	return {
		comments,
		text,
		mentions,
		images: own.flatMap((block) => (block.type === "image" ? [showMessageImage(block)] : [])),
	};
}

function readPrompt({ message, content, senders }: QueuedPrompt): WaitingPrompt {
	const { text, mentions, images, comments } = readContent(content);
	const place = text === "" ? -1 : content.findIndex((block) => isWritten(textOf(block)));
	const row = messageKey(message, place === -1 ? "rest" : place);
	const sender = senders?.at(0);
	const prompt = { identifier: message, mentions, images, comments, row };

	return sender ? { ...prompt, text: readFromSession(sender, text).text, writer: sender.session } : { ...prompt, text };
}

/** The text that the agent got for a prompt, when it did. */
function sentText({ transcript }: OpenHostSession, prompt: string): Written | undefined {
	const message = transcript.findLast((entry) => entry.type === "message" && entry.identifier === prompt);

	return message?.type === "message" ? readContent(message.content) : undefined;
}

type Written = { text: string; mentions: readonly Mention[] };

/** Whether an agent gets the same for two texts, which can name the same file by more or less of its path. */
function isSameText(one: Written, other: Written): boolean {
	const [first, second] = [one, other].map(({ text, mentions }) => toPrompt(text, mentions).text.trim());

	return first === second;
}

/** The queue of the session `session`. `taken` is what its model takes of images. */
export function createQueue(
	{ source, drafts, images: draftImages, actions, folder, confirmDiscard }: QueueOptions,
	session: string,
	taken: Accessor<ImagesTaken | undefined>,
): Accessor<SessionQueue> {
	/** The person tried to give a prompt another image, which the host does not take. */
	const wantedImages = signal(false);
	const isSaving = signal(false);

	// Each its own value, because a piece of an answer changes the session and nothing here.
	const queue = computed(() => source.opened(session).queue);
	const isLoaded = computed(() => source.opened(session).turn !== undefined);
	const sending = computed(() => actions.sendingQueued(session));
	const prompts = computed(() => queue().prompts.map(readPrompt));

	/** The change that the person began, unless its prompt went to the agent before they wrote something. */
	const begun = computed(() => {
		const draft = drafts.readEdit(session);

		if (!draft) return undefined;

		const prompt = prompts().find(({ identifier }) => identifier === draft.message);

		if (prompt) return { draft, prompt };

		// Nobody knows whether it still waits before the host brought the session, as after each time that another was open.
		if (!isLoaded()) return { draft };

		const sent = sentText(source.opened(session), draft.message);

		if (sent && isSameText(sent, draft)) return undefined;

		return { draft, ending: sent === undefined ? ("removed" as const) : ("sent" as const) };
	});

	/** The types of the images that a prompt keeps. */
	const typesOf = ({ message, images }: EditDraft) =>
		queue()
			.prompts.filter((prompt) => prompt.message === message)
			.flatMap(({ content }) => content)
			.flatMap((block) => (block.type === "image" && images.includes(block.image) ? [block.mediaType] : []));

	/** Whether the person changed the prompt, and the host does not have it so already. */
	const isChanged = (draft: EditDraft, prompt: WaitingPrompt | undefined) => {
		const { text, images, originalText, originalImages } = draft;
		const isOriginal = text === originalText && images.length === originalImages.length;

		return !isOriginal && !(prompt && isSameText(draft, prompt) && images.length === prompt.images.length);
	};

	/** Whether the field has the only copy of something. The text of a prompt that left is nowhere else. */
	const wouldLose = () => {
		const change = begun();

		return change !== undefined && (change.ending !== undefined || isChanged(change.draft, change.prompt));
	};

	const write = (change: Partial<EditDraft>) => {
		const draft = drafts.readEdit(session);

		if (draft) drafts.writeEdit(session, { ...draft, ...change });
	};

	const end = () => {
		wantedImages.set(false);
		drafts.writeEdit(session, undefined);
	};

	// The agent got the prompt as it was, so nothing of the person waits here. The host tells, and no press.
	effect(() => {
		if (isLoaded() && begun() === undefined && untracked(() => drafts.readEdit(session))) untracked(end);
	});

	/** Leaves the change that is there, and says whether the person let it go. */
	const leave = async () => {
		if (wouldLose() && !(await confirmDiscard())) return false;

		end();

		return true;
	};

	/** Whether the change is on its way. As another message it is so also after another session was open meanwhile. */
	const isOnItsWay = (ending: PromptEdit["ending"]) =>
		isSaving() || (ending !== undefined && actions.isSending(session));

	const save = async () => {
		const change = begun();

		if (!change || isOnItsWay(change.ending)) return;

		const { draft, prompt, ending } = change;

		// It goes to the host once that has said where.
		if (!prompt && !ending) return;

		if (!ending && !isChanged(draft, prompt)) return end();

		isSaving.set(true);

		const text = draft.text.trim();
		const isDone = prompt
			? await actions.changeQueued(session, draft.message, text, draft.images, prompt.comments, draft.mentions)
			: await actions.sendAnother(session, text, draft.mentions);

		isSaving.set(false);

		// What the person changed meanwhile stays, as another change.
		if (isDone && drafts.readEdit(session) === draft) end();
	};

	const remove = async (identifier: string) => {
		const images = prompts().find((prompt) => prompt.identifier === identifier)?.images ?? [];

		// The host forgets them with the prompt, and the row reads only the ones that it shows.
		await Promise.all(images.map((image) => source.readImage(session, image.identifier)));

		return actions.removeQueued(session, identifier);
	};

	const restore = async ({ text, mentions, images, comments }: WaitingPrompt) => {
		if (!(await leave())) return false;

		// Together, so that the text cannot go without them.
		batch(() => {
			const known = [...drafts.readMentions(session)];
			let restored = text;

			// A file with the name of another one that the draft has gets more of its path.
			for (const { start, end, mention } of findMentions(text, mentions).toReversed()) {
				const named = nameMention(mention, known);

				if (!known.includes(named)) known.push(named);

				restored = restored.slice(0, start) + named.text + restored.slice(end);
			}

			drafts.write(session, [drafts.read(session), restored].filter(isWritten).join("\n\n"));
			drafts.writeMentions(session, known);

			if (images.length > 0) draftImages().addAgain(images);

			if (comments.length > 0)
				drafts.writeComments(session, [...drafts.readComments(session), ...fromSent(comments, folder())]);
		});

		return true;
	};

	const edit = computed((): PromptEdit | undefined => {
		const change = begun();

		if (!change) return undefined;

		const { draft, prompt, ending } = change;
		const images = (prompt?.images ?? []).filter(({ identifier }) => draft.images.includes(identifier));

		return {
			identifier: draft.message,
			text: draft.text,
			write: (text) => write({ text }),
			mentions: draft.mentions,
			writeMentions: (mentions) => write({ mentions }),
			images: {
				images,
				isAdding: false,
				refused: wantedImages() ? [{ reason: "queued" }] : [],
				problem: findProblem(typesOf(draft), taken()),
				takesMore: false,
				addFiles: () => wantedImages.set(true),
				addPasted: () => wantedImages.set(true),
				refuseLink: () => wantedImages.set(true),
				pick: () => wantedImages.set(true),
				remove: (removed) => write({ images: draft.images.filter((image) => image !== removed.identifier) }),
				closeRefused: () => wantedImages.set(false),
			},
			comments: prompt?.comments ?? [],
			ending,
			isKnown: prompt !== undefined || ending !== undefined,
			isSaving: isOnItsWay(ending),
			save: () => void save(),
			cancel: async () => {
				await leave();
			},
		};
	});

	return computed((): SessionQueue => ({
		prompts: prompts(),
		reports: queue().reports ?? [],
		paused: queue().paused,
		wakes: queue().wakes,
		sending: sending(),
		edit: edit(),
		isSent: (prompt) => sentText(source.opened(session), prompt) !== undefined,
		change: async (identifier) => {
			if (begun()?.draft.message === identifier || !(await leave())) return;

			// It can go to the agent during the question.
			const prompt = prompts().find((candidate) => candidate.identifier === identifier);

			if (!prompt) return;

			const images = prompt.images.map((image) => image.identifier);

			drafts.writeEdit(session, {
				message: identifier,
				text: prompt.text,
				mentions: prompt.mentions,
				images,
				originalText: prompt.text,
				originalImages: images,
			});
		},
		remove,
		restore,
		sendNow: (prompt) => actions.sendQueued(session, prompt),
		move: (prompt, before) => actions.moveQueued(session, prompt, before),
		goOn: () => actions.continueQueue(session),
	}));
}
