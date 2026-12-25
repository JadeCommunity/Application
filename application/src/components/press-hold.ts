import type { Accessor } from "nsh";

import { cleanup, signal, untracked } from "nsh";

/** What a list shows while a press is on it. */
export type PressHold<Shown> = {
	/** What there is now, or what there was as the press went down. */
	shown: Accessor<Shown>;

	/** A press went down in the list. The view around all of its rows hears it, because a row can go. */
	hold: () => void;

	/** The press ended, whatever came of it. */
	end: () => void;

	/** Shows at once what there is now. */
	release: () => void;
};

/**
 * Keeps a list as it is from when a press goes down until it ends. NSH gives a press to its view only when that is still
 * there and still under the pointer, and a row can go to another group meanwhile, or another row can push it away.
 */
export function createPressHold<Shown>(now: Accessor<Shown>): PressHold<Shown> {
	const held = signal<{ shown: Shown }>();
	let frame: number | undefined;

	const release = () => {
		if (frame !== undefined) cancelAnimationFrame(frame);

		frame = undefined;
		held.set(undefined);
	};

	cleanup(release);

	return {
		shown: () => {
			const kept = held();

			return kept ? kept.shown : now();
		},
		hold: () => {
			release();
			held.set({ shown: untracked(now) });
		},
		end: () => {
			// The view hears of its press after this, in the same turn of the window. The next frame comes after both.
			frame ??= requestAnimationFrame(release);
		},
		release,
	};
}
