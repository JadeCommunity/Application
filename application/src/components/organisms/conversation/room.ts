import type { Accessor, AnimatedValue, LayoutAnimationAnimation } from "nsh";

import { createAnimatedValue, signal } from "nsh";

/** The room that the composer takes at the end of a transcript. */
export type TranscriptRoom = {
	/** The height that the transcript leaves free under its last message, in points. */
	height: Accessor<number>;

	/** How far the transcript is from its place, while it goes there with a motion of the composer. */
	shift: AnimatedValue;

	/** The layout gave the composer that height. It says whether that was not the end of a motion. */
	place: (points: number) => boolean;

	/** The composer gets higher by `growth` points, or lower, with that motion or at once. */
	move: (growth: number, transition?: LayoutAnimationAnimation) => Promise<void>;

	/** The transcript is that high, with the room at its end. */
	setContentHeight: (points: number) => void;
};

/**
 * Keeps the end of a transcript over its composer as that changes its height.
 *
 * What is attached to the composer comes and goes with a motion, and the end of the transcript goes with it. A change of
 * the scroll offset has none, so the transcript moves through a translation and takes its offset at rest. It never goes
 * down past its own place, where a line would be missing at the top. `isAtEnd` says whether the person reads there: who
 * reads further up stays where they are.
 */
export function createTranscriptRoom(viewHeight: Accessor<number>, isAtEnd: () => boolean): TranscriptRoom {
	const height = signal(0);
	const shift = createAnimatedValue(0);

	/** The height of the messages alone, and that of the composer once it is at rest. */
	let messagesHeight = 0;
	let nextHeight = 0;
	let moves = false;

	/** The scroll offset of the end of the transcript, with that much room under the last message. */
	const endOffset = (room: number) => Math.max(0, messagesHeight + room - viewHeight());

	return {
		height,
		shift,

		place: (points) => {
			// The motion takes the transcript there.
			if (moves && points === nextHeight) return false;

			moves = false;
			nextHeight = points;
			shift.set(0);
			height.set(points);

			return true;
		},

		move: async (growth, transition) => {
			nextHeight += growth;

			if (!transition) {
				moves = false;
				shift.set(0);

				return height.set(nextHeight);
			}

			if (!isAtEnd()) return height.set(nextHeight);

			// Room that goes is gone at once, with the messages where they were.
			if (nextHeight < height()) {
				shift.set(endOffset(nextHeight) - endOffset(height()));
				height.set(nextHeight);
			}

			moves = true;

			const { finished } = await shift.spring(endOffset(height()) - endOffset(nextHeight), transition);

			if (!finished) return;

			moves = false;
			shift.set(0);
			height.set(nextHeight);
		},

		setContentHeight: (points) => {
			messagesHeight = points - height();
		},
	};
}
