import type { ImagesTaken } from "./choices";
import type { Drafts } from "./drafts";
import type { ShownImage } from "./shown-images";
import type { SessionSource } from "./source";
import type { HostImage, HostImageRefusal, ImageOutcome } from "jade-client";
import type { Accessor } from "nsh";

import { batch, computed, effect, signal, untracked } from "nsh";
import { t } from "nsh/i18n";

import { formatCount } from "./format";

/** The extensions of the files that Jade adds as images. It converts those that no host takes. */
export const IMAGE_EXTENSIONS = ["png", "jpg", "jpeg", "gif", "webp", "heic", "heif", "avif", "tif", "tiff", "bmp"];

/** An image that waits in a composer. */
export type DraftImage = HostImage & {
	/** The name of its file. An image of the clipboard has none. */
	name?: string | null;
};

/**
 * Something that the person added and that is no image for a prompt. A link of a web page brings no file, and a prompt that
 * waits in the queue takes no other image. One of a prompt that left the queue can be gone from the host.
 */
export type RefusedImage = {
	reason: HostImageRefusal | "link" | "queued" | "notBack";
	name?: string | null;
};

/** Why the images cannot go with the message, which the host would refuse. */
export type ImagesProblem = { kind: "notTaken" | "tooLarge" } | { kind: "typeNotTaken"; mediaType: string };

/**
 * Why a model that takes the types `taken` cannot get images of these types. Nobody knows what it takes before the agent
 * says it, and then the host decides.
 */
export function findProblem(types: readonly string[], taken: ImagesTaken | undefined): ImagesProblem | undefined {
	if (types.length === 0 || !taken) return undefined;

	if (taken.length === 0) return { kind: "notTaken" };

	const other = types.find((type) => !taken.includes(type));

	return other === undefined ? undefined : { kind: "typeNotTaken", mediaType: other };
}

/** The images of a composer, and what the person does with them. */
export type ComposerImages = {
	images: readonly ShownImage[];

	/** Whether some are on their way, which a message waits for. */
	isAdding: boolean;

	/** What was not added last, until the person closes it or adds something else. */
	refused: readonly RefusedImage[];

	problem?: ImagesProblem;

	/** Whether the message can have others. */
	takesMore: boolean;

	/** Adds the images of files, by their `file:` URLs or their paths. */
	addFiles: (files: readonly string[]) => void;

	/** Adds images that came with their bytes, as from the clipboard. */
	addPasted: (files: readonly File[]) => void;

	/** Tells that a link is no file. */
	refuseLink: () => void;

	/** Lets the person pick files. */
	pick: () => void;

	remove: (image: ShownImage) => void;
	closeRefused: () => void;
};

/** What came of an image that was to be added. */
type Added = Extract<ImageOutcome, { kind: "added" }> | ({ kind: "refused" } & RefusedImage);

/** The images of a draft, which can take those of a prompt that left the queue. */
export type DraftImages = ComposerImages & {
	/** Adds images of a message that the host had, and says which ones are gone. */
	addAgain: (images: readonly ShownImage[]) => void;
};

/** What a draft has besides its images. */
type Adding = {
	/** How many times images are on their way. */
	count: number;

	refused: readonly RefusedImage[];

	/** Whether the images that were made to fit last do so together. */
	fit: boolean;
};

/** An image of a draft is a file of this process, which names it. */
function showDraftImage({ file, name, width, height }: DraftImage): ShownImage {
	return { identifier: file, file, name, width, height };
}

const NOTHING: Adding = { count: 0, refused: [], fit: true };

type ImageSource = Pick<SessionSource, "addImage" | "addImageFiles" | "fitImages" | "forgetImages" | "readImage"> & {
	/** Lets the person pick files. It gives none when they pick none. */
	pickImages: () => Promise<readonly string[]>;
};

/**
 * Gives the images of a composer by the identifier of its draft. `taken` is what the model of the session takes. While a
 * composer shows, its images change into ones that fit its model, so that the host refuses none that Jade can convert.
 */
export function createComposerImages(
	source: ImageSource,
	drafts: Drafts,
): (draft: string, taken: Accessor<ImagesTaken | undefined>) => Accessor<DraftImages> {
	const adding = signal<ReadonlyMap<string, Adding>>(new Map());

	const change = (draft: string, update: (current: Adding) => Partial<Adding>) =>
		adding.update((current) => {
			const held = current.get(draft) ?? NOTHING;

			return new Map(current).set(draft, { ...held, ...update(held) });
		});

	/** Runs what brings images, and adds them to the draft in their order. */
	const add = async (draft: string, bring: () => Promise<readonly Added[]>) => {
		change(draft, ({ count }) => ({ count: count + 1, refused: [] }));

		const outcomes = await bring();

		batch(() => {
			change(draft, ({ count, refused }) => ({
				count: count - 1,
				refused: [...refused, ...outcomes.filter((outcome) => outcome.kind === "refused")],
			}));

			const added = outcomes.flatMap((outcome) =>
				outcome.kind === "added" ? [{ ...outcome.image, name: outcome.name }] : [],
			);

			if (added.length > 0) drafts.writeImages(draft, [...drafts.readImages(draft), ...added]);
		});
	};

	const fit = async (draft: string, images: readonly DraftImage[], taken: ImagesTaken) => {
		change(draft, ({ count }) => ({ count: count + 1 }));

		const fitted = await source.fitImages(
			images.map(({ file }) => file),
			[...taken],
		);

		// Without one of them, the person took it away meanwhile, and the others are made to fit again.
		const isWhole = fitted.images.length === images.length;
		const replaced = new Map(
			images.flatMap(({ file }, index) =>
				isWhole && fitted.images[index].file !== file ? [[file, fitted.images[index]] as const] : [],
			),
		);

		batch(() => {
			change(draft, ({ count }) => ({ count: count - 1, fit: fitted.fit }));

			if (replaced.size > 0)
				drafts.writeImages(
					draft,
					drafts.readImages(draft).map((image) => {
						const smaller = replaced.get(image.file);

						return smaller ? { ...image, ...smaller } : image;
					}),
				);
		});

		if (replaced.size > 0) void source.forgetImages([...replaced.keys()]);
	};

	const addFiles = (draft: string, files: readonly string[]) => add(draft, () => source.addImageFiles([...files]));

	/** Adds an image of a message of the session that has the draft. It gets a file of its own. */
	const bringBack = async (session: string, image: ShownImage, index: number): Promise<Added> => {
		const read = await source.readImage(session, image.identifier);
		const [added] = read.kind === "done" ? await source.addImageFiles([read.file]) : [];

		// Its file has a name that nobody gave it.
		if (added?.kind === "added") return { kind: "added", image: added.image };

		return { kind: "refused", reason: "notBack", name: t("images.name", { number: formatCount(index + 1) }) };
	};

	const pick = async (draft: string) => {
		const files = await source.pickImages();

		if (files.length > 0) await addFiles(draft, files);
	};

	return (draft, taken) => {
		const images = computed(() => drafts.readImages(draft));
		const shown = computed(() => images().map(showDraftImage));

		effect(() => {
			const [current, types] = [images(), taken()];

			if (current.length > 0 && types && types.length > 0) untracked(() => void fit(draft, current, types));
		});

		const problem = (isAdding: boolean, isFit: boolean): ImagesProblem | undefined => {
			const types = images().map(({ mediaType }) => mediaType);
			const found = findProblem(types, taken());

			// Until all of them are there, they can still change into what the model takes.
			if (isAdding && found?.kind !== "notTaken") return undefined;

			const isTooLarge = !isFit && types.length > 0 && taken() !== undefined;

			return found ?? (isTooLarge ? { kind: "tooLarge" } : undefined);
		};

		return () => {
			const { count, refused, fit: isFit } = adding().get(draft) ?? NOTHING;

			return {
				images: shown(),
				isAdding: count > 0,
				refused,
				problem: problem(count > 0, isFit),
				takesMore: true,
				addFiles: (files) => void addFiles(draft, files),
				addPasted: (files) =>
					void add(draft, () =>
						Promise.all(files.map(async (file) => source.addImage(new Uint8Array(await file.arrayBuffer())))),
					),
				addAgain: (again) =>
					void add(draft, () => Promise.all(again.map((image, index) => bringBack(draft, image, index)))),
				refuseLink: () => change(draft, () => ({ refused: [{ reason: "link" }] })),
				pick: () => void pick(draft),
				remove: ({ identifier: file }) => {
					batch(() => {
						drafts.writeImages(
							draft,
							images().filter((image) => image.file !== file),
						);
						change(draft, () => ({ refused: [] }));
					});

					void source.forgetImages([file]);
				},
				closeRefused: () => change(draft, () => ({ refused: [] })),
			};
		};
	};
}
