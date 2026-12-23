import type { Accessor, Bounds, ViewRef } from "nsh";

import { effect, inputModality, signal } from "nsh";

/**
 * How much shows above and below the line of the caret, in points. It is more than a line, because NSH tells the place of
 * a caret only where it is in sight, and an arrow moves it to the line beside.
 */
const MARGIN = 30;

type Selection = { start: number; end: number };

type CaretFollowerOptions = {
	value: Accessor<string>;
	focused: Accessor<boolean>;
};

/**
 * Keeps the caret of a field in sight while the person moves it, in a field that is taller than what scrolls it. The
 * system does that only for a field that scrolls by itself. A caret that comes with a new text moves nothing, so that the
 * text shows from its start.
 */
export function createCaretFollower(options: CaretFollowerOptions) {
	const input = signal({ top: 0, height: 0 });
	const line = signal({ top: 0, height: 0 });
	let mark: ViewRef | undefined;
	let reported: Bounds | undefined;
	let selection: Selection = { start: 0, end: 0 };
	let written = "";
	let isGiven = false;

	effect(() => {
		if (options.value() !== written) isGiven = true;
	});

	const reveal = () => mark?.reveal({ vertical: "nearest", animated: false });

	/** Puts the mark where a jump to an end of the text goes. After any other key the caret is near its last line. */
	const markEnd = (offset: number) => {
		const { height } = line();

		if (offset === 0) line.set({ top: 0, height });

		if (offset === options.value().length) line.set({ top: input().height - height, height });
	};

	return {
		/** The place of the view that stands for the line of the caret, in the parent of the input. */
		markStyle: () => ({ top: input().top + line().top - MARGIN, height: line().height + 2 * MARGIN }),

		setMark: (view: ViewRef) => (mark = view),
		setInput: (bounds: Bounds) => input.set({ top: bounds.origin.y, height: bounds.size.height }),

		write: (text: string) => {
			written = text;
			isGiven = false;
		},

		select: (next: Selection) => {
			const offset = next.start === selection.start ? next.end : next.start;
			const isWhole = next.start === 0 && next.end === options.value().length;
			selection = next;

			// A new text comes with the caret at its end.
			if (isGiven && offset === options.value().length) return;

			isGiven = false;

			if (!options.focused() || isWhole || inputModality() !== "keyboard") return;

			markEnd(offset);
			reveal();
		},

		move: (bounds: Bounds) => {
			const isSame = reported?.origin.x === bounds.origin.x && reported.origin.y === bounds.origin.y;

			// NSH tells the place again after each scroll, and an empty one for a caret out of sight.
			if (bounds.size.height === 0 || isSame) return;

			reported = bounds;
			line.set({ top: bounds.origin.y, height: bounds.size.height });

			if (options.focused() && !isGiven) reveal();
		},
	};
}
