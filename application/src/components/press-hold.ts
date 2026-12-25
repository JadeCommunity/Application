import type { Accessor } from "nsh";

import { cleanup, signal, untracked } from "nsh";
import { currentWindow } from "nsh/desktop";

/**
 * The longest that a list stands still, in milliseconds. NSH calls a press a long one after 500, and four times that leaves
 * room for a slow hand.
 */
const LONGEST_HOLD_MILLISECONDS = 2000;

/** What a list shows while a press is on it. */
export type PressHold<Shown> = {
	/** What there is now, or what there was as the press went down. */
	shown: Accessor<Shown>;

	/** A press went down in the list. The view around all of its rows hears it, because a row can go. */
	hold: () => void;

	/** The button came up, and the press of a row can follow. */
	end: () => void;

	/** Shows at once what there is now, as after a touch that was cancelled. */
	release: () => void;
};

/**
 * Keeps a list as it is from when a press goes down until it ends. NSH gives a press to its view only when that is still
 * there and still under the pointer, and a row can go to another group meanwhile, or another row can push it away.
 *
 * The system can keep the release from the window, and NSH then ends the touch only as the next one begins. A list that
 * stands still until then would show old things without a sign of it. So the hold also ends as the window loses the focus,
 * which ends no touch by itself, and after a time. A press that goes on after that can be lost.
 */
export function createPressHold<Shown>(now: Accessor<Shown>): PressHold<Shown> {
	const held = signal<{ shown: Shown }>();
	let frame: number | undefined;
	let limit: ReturnType<typeof setTimeout> | undefined;

	const release = () => {
		clearTimeout(limit);

		if (frame !== undefined) cancelAnimationFrame(frame);

		frame = undefined;
		held.set(undefined);
	};

	cleanup(release);

	currentWindow().on("focusChange", ({ focused }) => {
		if (!focused) release();
	});

	return {
		shown: () => {
			const kept = held();

			return kept ? kept.shown : now();
		},
		hold: () => {
			release();
			held.set({ shown: untracked(now) });
			limit = setTimeout(release, LONGEST_HOLD_MILLISECONDS);
		},
		end: () => {
			// The view hears of its press after this, in the same turn of the window. The next frame comes after both. A window
			// that is hidden by then has none, and the limit still ends the hold.
			frame ??= requestAnimationFrame(release);
		},
		release,
	};
}
