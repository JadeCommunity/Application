import type { ReadImage, ShownImage } from "../sessions/shown-images";
import type { Accessor } from "nsh";

import { cleanup, effect, signal, untracked } from "nsh";

/** The file of an image, which can still be on its way from the host. */
export type ImageFile = {
	/** What `Image` shows it from, once that is there. */
	source: Accessor<string | undefined>;

	/** Whether the image did not come. */
	hasFailed: Accessor<boolean>;

	/** Asks for it again. */
	retry: () => void;

	/** `Image` could not show it. A file that made room for others comes back once. */
	lose: () => void;
};

/**
 * Gets an image from its host when it is drawn, so that a transcript brings only the images in sight. One that did not come
 * because the host was away comes once that is back.
 */
export function createImageFile(image: ShownImage, read: ReadImage, isAway: Accessor<boolean>): ImageFile {
	const source = signal(image.file);
	const hasFailed = signal(false);
	let isDrawn = true;
	let wasLost = false;

	cleanup(() => {
		isDrawn = false;
	});

	const load = async () => {
		hasFailed.set(false);

		const outcome = await read(image.identifier);

		if (!isDrawn) return;

		if (outcome.kind === "failed") return hasFailed.set(true);

		source.set(outcome.file);
	};

	if (image.file === undefined) void load();

	effect(() => {
		if (!isAway() && untracked(hasFailed)) void load();
	});

	return {
		source,
		hasFailed,
		retry: () => void load(),
		lose: () => {
			if (image.file !== undefined || wasLost) return hasFailed.set(true);

			wasLost = true;
			source.set(undefined);
			void load();
		},
	};
}
