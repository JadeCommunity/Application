import type { AttachedCard } from "./card";
import type { Accessor } from "nsh";

import { cleanup, signal } from "nsh";

import { DOUBLE_PRESS_MILLISECONDS } from "../../double-press";

/** What tells a card from the one before it. */
export function keyOf(card: AttachedCard | undefined): string | undefined {
	return card && (card.request?.identifier ?? `answered/${card.answeredElsewhere?.identifier}`);
}

/** What the person answers with a press on the card. */
export function contentOf(card: AttachedCard | undefined): string | undefined {
	return card && JSON.stringify([keyOf(card), card.request]);
}

/**
 * Whether a card is in its place for so long that a press on it is meant for it, and for what it asks now. The one before a
 * card had its answers in the same place, and a card can come under a pointer that presses something else (T-0191).
 */
export type Readiness = {
	isReady: (card: AttachedCard) => boolean;

	/** The time begins again, once the card is in its place in that many seconds. */
	wait: (seconds?: number) => void;

	forget: () => void;
};

export function createReadiness(card: Accessor<AttachedCard | undefined>): Readiness {
	/** The last card that was in its place for long enough, with what it asked. */
	const ready = signal<string>();
	let readyAt = 0;
	let waiting: ReturnType<typeof setTimeout> | undefined;

	cleanup(() => clearTimeout(waiting));

	return {
		isReady: (asked) => contentOf(asked) === ready() && keyOf(asked) === keyOf(card()),
		wait: (seconds = 0) => {
			// Another card can come before the time of this one is over.
			const waits = contentOf(card());

			readyAt = Math.max(readyAt, Date.now() + seconds * 1000 + DOUBLE_PRESS_MILLISECONDS);
			clearTimeout(waiting);
			waiting = setTimeout(() => ready.set(waits), readyAt - Date.now());
		},
		forget: () => {
			ready.set(undefined);
			clearTimeout(waiting);
		},
	};
}
