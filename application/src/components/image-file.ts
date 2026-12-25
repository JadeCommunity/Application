import type { ReadImage, ShownImage } from "../sessions/shown-images";
import type { Accessor } from "nsh";

import { batch, cleanup, computed, effect, signal, untracked } from "nsh";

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

	// How many times the host was there, or came back. A failure counts until the host comes back the next time.
	const returns = computed<number>((previous = 0) => (isAway() ? previous : previous + 1));
	const failedIn = signal<number>();
	const hasFailed = () => failedIn() === returns();
	const fail = () => failedIn.set(untracked(returns));
	let isDrawn = true;
	let wasLost = false;

	cleanup(() => {
		isDrawn = false;
	});

	const load = async () => {
		const outcome = await read(image.identifier);

		if (!isDrawn) return;

		if (outcome.kind === "failed") return fail();

		batch(() => {
			failedIn.set(undefined);
			source.set(outcome.file);
		});
	};

	const retry = () => {
		failedIn.set(undefined);
		void load();
	};

	if (image.file === undefined) void load();

	// What failed before the host came back is asked for again.
	effect(() => {
		if (returns() > (untracked(failedIn) ?? Infinity)) void load();
	});

	return {
		source,
		hasFailed,
		retry,
		lose: () => {
			if (image.file !== undefined || wasLost) return fail();

			wasLost = true;
			source.set(undefined);
			retry();
		},
	};
}
