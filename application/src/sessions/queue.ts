import type { SessionActions } from "./actions";
import type { ImagesTaken } from "./choices";
import type { Drafts, EditDraft } from "./drafts";
import type { OpenHostSession } from "./host-open-session";
import type { ComposerImages, ImagesProblem } from "./images";
import type { ShownImage } from "./shown-images";
import type { SessionSource } from "./source";
import type { ContentBlock, QueuedPrompt, QueuePause } from "jade-client";
import type { Accessor } from "nsh";

import { computed, effect, signal, untracked } from "nsh";

import { isWritten } from "./drafts";
import { showMessageImage } from "./shown-images";
import { messageKey, textOf } from "./transcript";

/** A prompt that waits, as its row shows it. */
export type WaitingPrompt = {
	/** The message that it becomes. */
	identifier: string;

	/** It is empty in a prompt that has only images. */
	text: string;

	images: readonly ShownImage[];

	/** The row of the transcript that its text becomes, or its images when it has no text. */
	row: string;
};

/** A prompt of the queue that the person changes in the composer. What they wrote there before waits meanwhile. */
export type PromptEdit = {
	/** The prompt that changes. */
	identifier: string;

	text: string;
	write: (text: string) => void;

	/** Those that it keeps. */
	images: ComposerImages;

	/**
	 * Why it cannot change any more. The agent has it, or somebody removed it. The text stays, and the person can send it as
	 * another message.
	 */
	ending?: "sent" | "removed";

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

	/** Why they wait for the person, and not for the turn alone. */
	paused?: QueuePause;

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
	 * while no turn runs would go at once.
	 */
	restore: (prompt: WaitingPrompt) => Promise<void>;

	sendNow: (prompt: string) => Promise<void>;

	/** Moves a prompt before another one, or to the end. It resolves once the host did it, or did not. */
	move: (prompt: string, before: string | undefined) => Promise<void>;

	goOn: () => Promise<void>;
};

type QueueOptions = {
	source: Pick<SessionSource, "opened" | "readImage" | "addImageFiles">;
	drafts: Drafts;
	actions: Pick<
		SessionActions,
		"changeQueued" | "removeQueued" | "moveQueued" | "sendQueued" | "sendingQueued" | "continueQueue" | "sendAnother"
	>;

	/** Asks before a change that the person wrote is lost. */
	confirmDiscard: () => Promise<boolean>;
};

/** The text of a message, and its images. The person writes one text, after its images. */
function readContent(content: readonly ContentBlock[]) {
	return {
		text: content.flatMap((block) => (isWritten(textOf(block)) ? [textOf(block)] : [])).join("\n\n"),
		images: content.flatMap((block) => (block.type === "image" ? [showMessageImage(block)] : [])),
	};
}

function readPrompt({ message, content }: QueuedPrompt): WaitingPrompt {
	const place = content.findIndex((block) => isWritten(textOf(block)));

	return { identifier: message, ...readContent(content), row: messageKey(message, place === -1 ? "images" : place) };
}

/** The text that the agent got for a prompt, when it did. */
function sentText({ transcript }: OpenHostSession, prompt: string): string | undefined {
	const message = transcript.findLast((entry) => entry.type === "message" && entry.identifier === prompt);

	return message?.type === "message" ? readContent(message.content).text : undefined;
}

/** Why the images of a prompt cannot go to the model that is picked now. */
function findProblem(
	images: readonly ShownImage[],
	taken: ImagesTaken | undefined,
	typeOf: (image: string) => string | undefined,
): ImagesProblem | undefined {
	if (images.length === 0 || !taken) return undefined;

	if (taken.length === 0) return { kind: "notTaken" };

	const other = images.map(({ identifier }) => typeOf(identifier)).find((type) => type && !taken.includes(type));

	return other ? { kind: "typeNotTaken", mediaType: other } : undefined;
}

/** The queue of the session `session`. `taken` is what its model takes of images. */
export function createQueue(
	{ source, drafts, actions, confirmDiscard }: QueueOptions,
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

		// Nobody knows whether it still waits before the host brought the session.
		if (!isLoaded()) return { draft };

		const sent = sentText(source.opened(session), draft.message);

		if (sent !== undefined && sent.trim() === draft.text.trim()) return undefined;

		return { draft, ending: sent === undefined ? ("removed" as const) : ("sent" as const) };
	});

	const typeOf = (image: string) =>
		queue()
			.prompts.flatMap(({ content }) => content)
			.flatMap((block) => (block.type === "image" && block.image === image ? [block.mediaType] : []))
			.at(0);

	const isChanged = () => {
		const change = begun();

		if (!change) return false;

		const { draft, prompt } = change;

		return !prompt || draft.text !== prompt.text || draft.images.length < prompt.images.length;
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
		if (isChanged() && !(await confirmDiscard())) return false;

		end();

		return true;
	};

	const save = async () => {
		const change = begun();

		if (!change || isSaving()) return;

		const { draft, prompt } = change;

		if (!isChanged()) return end();

		isSaving.set(true);

		const text = draft.text.trim();
		const isDone = prompt
			? await actions.changeQueued(session, draft.message, text, draft.images)
			: await actions.sendAnother(session, text);

		isSaving.set(false);

		// What the person wrote meanwhile stays, as another change.
		if (isDone && drafts.readEdit(session)?.text === draft.text) end();
	};

	const restore = async ({ text, images }: WaitingPrompt) => {
		if (!(await leave())) return;

		drafts.write(session, [drafts.read(session), text].filter(isWritten).join("\n\n"));

		// The host forgot the images with the prompt, and their files are still here because the row showed them.
		const files = await Promise.all(images.map(({ identifier }) => source.readImage(session, identifier)));
		const added = await source.addImageFiles(files.flatMap((read) => (read.kind === "done" ? [read.file] : [])));

		drafts.writeImages(session, [
			...drafts.readImages(session),
			...added.flatMap((outcome) => (outcome.kind === "added" ? [outcome.image] : [])),
		]);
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
			images: {
				images,
				isAdding: false,
				refused: wantedImages() ? [{ reason: "queued" }] : [],
				problem: findProblem(images, taken(), typeOf),
				takesMore: false,
				addFiles: () => wantedImages.set(true),
				addPasted: () => wantedImages.set(true),
				refuseLink: () => wantedImages.set(true),
				pick: () => wantedImages.set(true),
				remove: (removed) => write({ images: draft.images.filter((image) => image !== removed.identifier) }),
				closeRefused: () => wantedImages.set(false),
			},
			ending,
			isSaving: isSaving(),
			save: () => void save(),
			cancel: async () => {
				await leave();
			},
		};
	});

	return computed((): SessionQueue => ({
		prompts: prompts(),
		paused: queue().paused,
		sending: sending(),
		edit: edit(),
		isSent: (prompt) => sentText(source.opened(session), prompt) !== undefined,
		change: async (identifier) => {
			if (begun()?.draft.message === identifier || !(await leave())) return;

			// It can go to the agent during the question.
			const prompt = prompts().find((candidate) => candidate.identifier === identifier);

			if (prompt)
				drafts.writeEdit(session, {
					message: identifier,
					text: prompt.text,
					images: prompt.images.map((image) => image.identifier),
				});
		},
		remove: (prompt) => actions.removeQueued(session, prompt),
		restore,
		sendNow: (prompt) => actions.sendQueued(session, prompt),
		move: (prompt, before) => actions.moveQueued(session, prompt, before),
		goOn: () => actions.continueQueue(session),
	}));
}
