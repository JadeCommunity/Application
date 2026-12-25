import type { Accessor } from "nsh";

import { cleanup, computed, effect, signal, untracked } from "nsh";

/** A thought of up to this many characters is about one line, which is not worth the room of an excerpt. */
const SHORT_THOUGHT = 80;

/** How long a thought goes on past that before its excerpt shows, and how long an excerpt shows at least. */
const WAITING_MILLISECONDS = 300;
const LEAST_MILLISECONDS = 1000;

/**
 * How long an excerpt stays after its thought while the agent goes on. A tool often takes less, and the next thought then
 * goes on in the same room, so that a run moves once and not twice for each thought.
 */
const LINGERING_MILLISECONDS = 3000;

type Showing = {
	/** The last thought, by its key, and its text so far. */
	key: Accessor<string | undefined>;
	text: Accessor<string>;

	/** Whether the agent writes it now. */
	isWritten: Accessor<boolean>;

	/** Whether the excerpt waits for the next thought after its own. */
	lingers: Accessor<boolean>;
};

/**
 * Says whether the excerpt of a thought shows by itself: while the agent writes it, and a moment longer. A short thought and
 * one that comes in one piece open none, and one that shows stays a moment, so that nothing flashes open and shut.
 */
export function createShowing({ key, text, isWritten, lingers }: Showing): Accessor<boolean> {
	const shows = signal(false);

	const firstLength = computed(() => {
		key();

		return untracked(text).length;
	});

	const isWorthIt = computed(() => isWritten() && text().length > SHORT_THOUGHT && text().length > firstLength());

	let shownAt = 0;

	effect(() => {
		const next = isWorthIt();
		const lingering = lingers() ? LINGERING_MILLISECONDS : 0;

		if (next === untracked(shows)) return;

		const wait = next ? WAITING_MILLISECONDS : Math.max(lingering, shownAt + LEAST_MILLISECONDS - Date.now());

		const timer = setTimeout(() => {
			shownAt = Date.now();
			shows.set(next);
		}, wait);

		cleanup(() => clearTimeout(timer));
	});

	return shows;
}
