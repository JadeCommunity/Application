import type { Accessor } from "nsh";

import { cleanup, computed, effect, signal, untracked } from "nsh";

/** A thought of up to this many characters is about one line, which is not worth the room of an excerpt. */
const SHORT_THOUGHT = 80;

/** How long a thought goes on past that before its excerpt shows, and how long an excerpt shows at least. */
const WAITING_MILLISECONDS = 300;
const LEAST_MILLISECONDS = 1000;

/**
 * Says whether the excerpt of a thought shows by itself: while the agent writes it. A short thought and one that comes in
 * one piece have none, and one that shows stays a moment, so that nothing flashes open and shut.
 */
export function createShowing(text: Accessor<string>, isWritten: Accessor<boolean>): Accessor<boolean> {
	const shows = signal(false);
	const firstLength = untracked(text).length;
	const isWorthIt = computed(() => isWritten() && text().length > SHORT_THOUGHT && text().length > firstLength);

	let shownAt = 0;

	effect(() => {
		const next = isWorthIt();

		if (next === untracked(shows)) return;

		const wait = next ? WAITING_MILLISECONDS : Math.max(0, shownAt + LEAST_MILLISECONDS - Date.now());

		const timer = setTimeout(() => {
			shownAt = Date.now();
			shows.set(next);
		}, wait);

		cleanup(() => clearTimeout(timer));
	});

	return shows;
}
