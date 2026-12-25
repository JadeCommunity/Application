import type { Accessor, ViewRef } from "nsh";

import { cleanup, computed, keymap, linkedSignal, signal } from "nsh";

/** The whole of a stop, or the button in it with that name. */
const WHOLE = "whole";

type Place = { stop: string; part: string };

/** The keyboard in the list. Tab stops at one thing in it, and the arrows move between them. */
export type Stops = {
	/** Whether Tab stops at that part of a stop now. */
	isCurrent: (stop: string, part?: string) => boolean;

	/** Takes the element of a part, until the component that made it goes away. */
	keep: (stop: string, element: ViewRef, part?: string) => void;

	/** The element of a stop, while it is there. */
	element: (stop: string) => ViewRef | undefined;

	/** Moves the keyboard to a stop, or to where Tab would. */
	focus: (stop?: string) => void;

	/** Forgets where the arrows went, so that Tab comes in at the first place again. */
	reset: () => void;

	hasKeyboard: Accessor<boolean>;

	/** The keyboard came into the list. */
	enter: () => void;

	/** The keyboard left the list. It says whether the person took it out, and it did not go with the stop that had it. */
	leave: () => boolean;
};

type StopsOptions = {
	/** Everything that the arrows reach, from the top. */
	order: Accessor<string[]>;

	/** The names of the buttons that a stop can have, from the left. The right arrow goes from one to the next. */
	buttons: readonly string[];

	/** Where Tab comes in while the arrows went nowhere. Without one, that is at the top. */
	start: Accessor<string | undefined>;

	/** Reads what is open. The arrows start again at that with each opening, also of what is open already. */
	opened?: () => void;

	/** The stop that another one became, such as the row of a session that changed its group. */
	follow: (stop: string) => string | undefined;

	/** The keyboard moves to a stop, which has to come in sight. */
	onReach: (stop: string) => void;

	/** Takes the right arrow, or the left one, before the buttons of the stop, and says whether it did. */
	takesSide?: (stop: string, direction: "left" | "right") => boolean;

	/** The right arrow, or the left one, on a stop without a button in that direction. */
	onSide?: (stop: string, direction: "left" | "right") => void;

	/** The down arrow on the last stop. */
	onPastEnd?: () => void;
};

export function createStops({
	order,
	buttons,
	start,
	opened,
	follow,
	onReach,
	takesSide,
	onSide,
	onPastEnd,
}: StopsOptions): Stops {
	const place = linkedSignal<Place | undefined>(() => {
		opened?.();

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

			return stop === undefined ? undefined : { stop, part: WHOLE };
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

	const focus = (stop?: string) => {
		const next = stop === undefined ? current() : { stop, part: WHOLE };

		if (next) focusOn(next);
	};

	const move = (steps: number) => {
		const stops = order();
		const index = stops.indexOf(current()?.stop ?? "") + steps;

		if (onPastEnd && steps === 1 && index === stops.length) return onPastEnd();

		const stop = stops.at(Math.min(Math.max(index, 0), stops.length - 1));

		if (stop !== undefined) focusOn({ stop, part: WHOLE });
	};

	const moveSideways = (direction: "left" | "right") => {
		const from = current();

		if (!from) return;

		if (from.part === WHOLE && takesSide?.(from.stop, direction)) return;

		const parts = [WHOLE, ...buttons].filter((part) => elements.has(elementKey({ stop: from.stop, part })));
		const part = parts.at(Math.max(0, parts.indexOf(from.part) + (direction === "right" ? 1 : -1)));

		if (part !== undefined && part !== from.part) return focusOn({ stop: from.stop, part });

		onSide?.(from.stop, direction);
	};

	let unbind = () => {};

	cleanup(() => unbind());

	const leave = () => {
		const left = place();

		hasKeyboard.set(false);
		unbind();

		if (!left) return true;

		if (order().includes(left.stop)) {
			// The button of a row goes with the keyboard.
			place.set({ ...left, part: WHOLE });

			return true;
		}

		// The keyboard went with the row that had it, and would be nowhere.
		const next = follow(left.stop);

		focus(next !== undefined && order().includes(next) ? next : undefined);

		return false;
	};

	return {
		isCurrent: (stop, part = WHOLE) => current()?.stop === stop && current()?.part === part,

		keep: (stop, element, part = WHOLE) => {
			const key = elementKey({ stop, part });

			elements.set(key, element);
			cleanup(() => {
				if (elements.get(key) === element) elements.delete(key);
			});
		},

		element: (stop) => elements.get(elementKey({ stop, part: WHOLE })),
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
