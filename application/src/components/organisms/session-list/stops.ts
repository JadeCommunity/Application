import type { Accessor, ViewRef } from "nsh";

import { cleanup, computed, keymap, linkedSignal, signal } from "nsh";

/** What of a stop has the keyboard: the whole of it, or the button in it. */
export type StopPart = "whole" | "button";

type Place = { stop: string; part: StopPart };

/** The keyboard in the list. Tab stops at one thing in it, and the arrows move between them. */
export type Stops = {
	/** Whether Tab stops at that part of a stop now. */
	isCurrent: (stop: string, part?: StopPart) => boolean;

	/** Takes the element of a part, until the component that made it goes away. */
	keep: (stop: string, element: ViewRef, part?: StopPart) => void;

	/** The element of a stop, while it is there. */
	element: (stop: string) => ViewRef | undefined;

	/** Moves the keyboard to where Tab would. */
	focus: () => void;

	/** Forgets where the arrows went, so that Tab comes in at the first place again. */
	reset: () => void;

	hasKeyboard: Accessor<boolean>;

	/** The keyboard came into the list, or left it. */
	enter: () => void;
	leave: () => void;
};

type StopsOptions = {
	/** Everything that the arrows reach, from the top. */
	order: Accessor<string[]>;

	/** Where Tab comes in while the arrows went nowhere. Without one, that is at the top. */
	start: Accessor<string | undefined>;

	/** Reads what is open. The arrows start again at that with each opening, also of what is open already. */
	opened: () => void;

	/** The stop that another one became, such as the row of a session that changed its group. */
	follow: (stop: string) => string | undefined;

	/** The keyboard moves to a stop, which has to come in sight. */
	onReach: (stop: string) => void;

	/** The right arrow, or the left one, on a stop without a button in that direction. */
	onSide: (stop: string, direction: "left" | "right") => void;
};

export function createStops({ order, start, opened, follow, onReach, onSide }: StopsOptions): Stops {
	const place = linkedSignal<Place | undefined>(() => {
		opened();

		return undefined;
	});

	const hasKeyboard = signal(false);
	const elements = new Map<string, ViewRef>();
	const elementKey = ({ stop, part }: Place) => `${part} ${stop}`;

	const current = computed(
		(): Place | undefined => {
			const stops = order();
			const reached = place();

			if (reached && stops.includes(reached.stop)) return reached;

			const first = start();
			const stop = first !== undefined && stops.includes(first) ? first : stops.at(0);

			return stop === undefined ? undefined : { stop, part: "whole" };
		},
		// Every row reads it, and the list changes far more often than the place.
		{ equals: (previous, next) => previous?.stop === next?.stop && previous?.part === next?.part },
	);

	const focusOn = (next: Place) => {
		place.set(next);

		// Only what Tab stops at takes the keyboard, and this is that at the end of the turn.
		queueMicrotask(() => {
			elements.get(elementKey(next))?.focus();
			onReach(next.stop);
		});
	};

	const focus = () => {
		const next = current();

		if (next) focusOn(next);
	};

	const move = (steps: number) => {
		const stops = order();
		const index = stops.indexOf(current()?.stop ?? "") + steps;
		const stop = stops.at(Math.min(Math.max(index, 0), stops.length - 1));

		if (stop !== undefined) focusOn({ stop, part: "whole" });
	};

	const moveSideways = (direction: "left" | "right") => {
		const from = current();

		if (!from) return;

		const to: Place = { stop: from.stop, part: direction === "right" ? "button" : "whole" };

		if (to.part !== from.part && elements.has(elementKey(to))) return focusOn(to);

		onSide(from.stop, direction);
	};

	let unbind = () => {};

	cleanup(() => unbind());

	const leave = () => {
		const left = place();

		hasKeyboard.set(false);
		unbind();

		if (!left) return;

		// The button of a row goes with the keyboard.
		if (order().includes(left.stop)) return place.set({ ...left, part: "whole" });

		// The keyboard went with the row that had it, and would be nowhere.
		const next = follow(left.stop);

		if (next !== undefined && order().includes(next)) return focusOn({ stop: next, part: "whole" });

		focus();
	};

	return {
		isCurrent: (stop, part = "whole") => current()?.stop === stop && current()?.part === part,

		keep: (stop, element, part = "whole") => {
			const key = elementKey({ stop, part });

			elements.set(key, element);
			cleanup(() => {
				if (elements.get(key) === element) elements.delete(key);
			});
		},

		element: (stop) => elements.get(elementKey({ stop, part: "whole" })),
		focus,
		reset: () => place.set(undefined),
		hasKeyboard,

		enter: () => {
			hasKeyboard.set(true);
			place.set(current());
			unbind();

			const bindings = {
				up: () => move(-1),
				down: () => move(1),
				home: () => move(-Infinity),
				end: () => move(Infinity),
				left: () => moveSideways("left"),
				right: () => moveSideways("right"),
			};

			unbind = keymap.bind(bindings, { repeat: true });
		},

		leave,
	};
}
