import type { Accessor, LayoutAnimationAnimation, ViewRef } from "nsh";

import { computed, effect, reduceMotion, signal, untracked } from "nsh";

import { fadeWithLessMotion } from "../../motion";
import { GAP } from "./classes";

/** How much of a row shows where the list is cut, in points, so that the person sees that more follow. */
const CUT_ROW = 20;

/** The height of the queue, which changes with a motion, or at once when a prompt goes into the transcript. */
export type QueueHeight = {
	/** All of the card. Without one, it is as high as what it holds. */
	card: Accessor<number | undefined>;

	/** The rows, which scroll when they are higher. */
	rows: Accessor<number | undefined>;

	/** Whether a line joined over the rows and has no room yet. The card keeps to its end until then. */
	isPushed: Accessor<boolean>;

	/** The layout gave a part of the card that height. */
	measure: (part: string, points: number) => void;

	/** A line is gone, and comes as a new one the next time. */
	forget: (line: string) => void;
};

type QueueHeightOptions = {
	/** The names of the lines and of the rows that show, from the top, and of the lines under the rows. */
	lines: Accessor<readonly string[]>;
	rows: Accessor<readonly string[]>;
	foot: Accessor<readonly string[]>;

	/** Whether the host has brought the session. What the queue has then is there from the first frame. */
	isLoaded: Accessor<boolean>;

	/** The most that the rows take, in points. */
	maximum: Accessor<number>;

	/** Whether what a part shows went into the transcript. */
	hasStarted: (part: string) => boolean;

	card: () => ViewRef | undefined;

	/** What its edge takes over and under the parts, and what is between it and the composer, in points. */
	edges: number;
	space: number;

	/** The motion of a change that comes now. */
	transition: () => LayoutAnimationAnimation;

	/** The card gets higher by `growth` points, or lower, with that motion or at once. */
	onMove: (growth: number, transition?: LayoutAnimationAnimation) => void;
};

export function areSame(previous: readonly string[], next: readonly string[]): boolean {
	return previous.length === next.length && next.every((part, at) => part === previous[at]);
}

export function createQueueHeight(options: QueueHeightOptions): QueueHeight {
	const heights = signal<ReadonlyMap<string, number>>(new Map());

	const parts = computed(() => [...options.lines(), ...options.rows(), ...options.foot()], { equals: areSame });

	/** A part has its room once its height is known, so all of it comes out from behind the field together. */
	const placed = computed(() => parts().filter((part) => heights().has(part)), { equals: areSame });

	const first = computed<readonly string[] | undefined>(
		(previous) => previous ?? (options.isLoaded() ? parts() : undefined),
	);

	/** The layout has not measured what was there from the start. */
	const isNew = computed(
		() => first() === undefined || parts().some((part) => first()?.includes(part) && !heights().has(part)),
	);

	const sum = (shown: readonly string[]) => {
		const known = shown.flatMap((part) => heights().get(part) ?? []);

		return known.reduce((total, height) => total + height, 0) + Math.max(0, known.length - 1) * GAP;
	};

	const rows = computed(() => {
		const whole = sum(options.rows());
		const maximum = options.maximum();

		if (whole <= maximum) return whole;

		let height = 0;

		for (const row of options.rows()) {
			const next = height + (heights().get(row) ?? 0) + GAP;

			// It ends in the middle of the row that does not fit.
			if (next + CUT_ROW > maximum) return Math.min(maximum, height + CUT_ROW);

			height = next;
		}

		return maximum;
	});

	const isPushed = computed(() => !isNew() && options.lines().some((line) => !heights().has(line)));

	/** The card keeps its height until a new line has one, and until one of the rows has that take the place of a line. */
	const isKept = computed(() => isPushed() || (parts().length > 0 && placed().length === 0));

	const card = computed<number>((previous = 0) => {
		if (isKept()) return previous;

		const shares = [sum(options.lines()), rows(), sum(options.foot())].filter((height) => height > 0);

		return shares.length === 0
			? 0
			: shares.reduce((total, height) => total + height, options.edges + (shares.length - 1) * GAP);
	});

	let shown: { height: number; parts: readonly string[] } | undefined;

	effect(() => {
		if (isNew() || isKept()) return;

		const before = shown;
		const now = { height: card() > 0 ? card() + options.space : 0, parts: placed() };

		shown = now;

		if (before === undefined) return;

		const growth = now.height - before.height;
		const isOther = !areSame(before.parts, now.parts);

		untracked(() => {
			// A prompt that starts goes into the transcript by itself, and the rows under it stay where they are. A part that
			// only wraps anew, as in a window of another width, has no motion either.
			const isStart = before.parts.some((part) => !now.parts.includes(part) && options.hasStarted(part));
			const isStill = !isOther || isStart;

			if (!isStill) fadeWithLessMotion();

			if (growth === 0) return;

			if (isStill || reduceMotion()) return options.onMove(growth);

			const transition = options.transition();

			options.card()?.animateLayout(transition);
			options.onMove(growth, transition);
		});
	});

	return {
		card: () => (isNew() ? undefined : card()),
		rows: () => (isNew() ? undefined : rows()),
		isPushed,
		forget: (line) => heights.update((current) => new Map([...current].filter(([part]) => part !== line))),
		measure: (part, points) => {
			if (heights().get(part) !== points) heights.update((current) => new Map(current).set(part, points));
		},
	};
}
