import type { Accessor, AnimatedValue, Bounds, GestureResponderEvent, ScrollRef } from "nsh";

import { cleanup, computed, createAnimatedValue, effect, keymap, reduceMotion, signal, untracked } from "nsh";

import { spring } from "../../motion";

// better-motion: 0.3 s is its spring for a small swap.
export const SWAP = spring(0.3);

/** How close to an edge of what scrolls the pointer scrolls it, in points, and how far each time. */
const EDGE = 24;
const STEP = 5;
const STEP_MILLISECONDS = 16;

/** A press that ends a drag comes within this time after it, in milliseconds. */
const PRESS_MILLISECONDS = 50;

/** The rows as they stood when the pointer took one of them. */
type Drag = {
	key: string;
	order: readonly string[];
	places: ReadonlyMap<string, Place>;

	/** Where the pointer took it, in the window, and how far the list was scrolled. */
	from: number;
	scrolled: number;
};

type Place = { top: number; height: number };

/** The rows of a list that the pointer moves. */
export type Reorder = {
	/** The row that the pointer holds, or that goes to its new place now. */
	held: Accessor<string | undefined>;

	/** The order to draw. While the person moves a row it stays, and the rows show their new places with a motion. */
	order: Accessor<readonly string[]>;

	/** How far a row is from its place. */
	offset: (key: string) => AnimatedValue;

	/** The layout gave a row its place in the list. */
	place: (key: string, bounds: Bounds) => void;

	/** What a row does with the pointer. */
	take: (key: string, event: GestureResponderEvent) => void;
	move: (event: GestureResponderEvent) => void;
	release: () => void;
	letGo: () => void;

	/** Whether the pointer moved a row until now, so that letting go of it is no press. */
	hasMoved: () => boolean;

	setScroll: (element: ScrollRef) => void;
	scrolled: (offset: number) => void;
};

type ReorderOptions = {
	keys: Accessor<readonly string[]>;

	/** The space between two rows, in points. */
	gap: number;

	/** The pointer moves a row from here on, so its press is over. */
	onTake: () => void;

	/** The person put a row before another one, or at the end. It resolves once the keys follow, or do not. */
	onMove: (key: string, before: string | undefined) => Promise<unknown>;

	/** The pointer let go of a row, whose press took the caret from where the person writes. */
	onRelease: () => void;
};

export function createReorder({ keys, gap, onTake, onMove, onRelease }: ReorderOptions): Reorder {
	const drag = signal<Drag>();
	const offsets = new Map<string, AnimatedValue>();
	const places = new Map<string, Place>();

	/** How far each row goes to make room for the one that the pointer holds. */
	let shifts = new Map<string, number>();
	let pointer = 0;
	let offset = 0;
	let region: ScrollRef | undefined;
	let edges: { top: number; bottom: number } | undefined;
	let scrolling: ReturnType<typeof setInterval> | undefined;
	let unbind = () => {};
	let releasedAt = 0;

	/** The pointer moves a row now. After that the row still goes to its place, and the host can take long to answer. */
	let isHolding = false;

	const offsetOf = (key: string) => {
		const held = offsets.get(key) ?? createAnimatedValue(0);
		offsets.set(key, held);

		return held;
	};

	const hasSameRows = ({ order }: Drag) => keys().length === order.length && order.every((key) => keys().includes(key));

	// A row that comes or goes meanwhile, as when a turn ends, ends the drag, because no place is what it was. It stays
	// ended when the same rows are back, as those of a session that the host brings again.
	const taken = computed((previous?: { held?: Drag; isOver: boolean }) => {
		const held = drag();
		const wasOver = previous !== undefined && previous.held === held && previous.isOver;

		return { held, isOver: held === undefined || wasOver || !hasSameRows(held) };
	});

	const current = computed(() => (taken().isOver ? undefined : taken().held));

	const goTo = (key: string, place: number) => {
		const value = offsetOf(key);

		if (!reduceMotion()) return value.spring(place, SWAP);

		value.set(place);

		return Promise.resolve();
	};

	const stopScrolling = () => {
		clearInterval(scrolling);
		scrolling = undefined;
	};

	const end = () => {
		isHolding = false;
		stopScrolling();
		unbind();
		shifts = new Map();

		for (const value of offsets.values()) value.set(0);
	};

	// The rows take their new order in the same change that puts them back in their places, so nothing moves.
	effect(() => {
		if (current() === undefined) end();
	});

	cleanup(end);

	/** Puts the row under the pointer, and has the others make room for it. */
	const follow = () => {
		const held = isHolding ? untracked(current) : undefined;
		const own = held?.places.get(held.key);
		const last = held?.places.get(held.order.at(-1) ?? "");

		if (!held || !own || !last) return;

		const wanted = pointer - held.from + offset - held.scrolled;
		const moved = Math.min(last.top + last.height - own.top - own.height, Math.max(-own.top, wanted));
		const index = held.order.indexOf(held.key);

		offsetOf(held.key).set(moved);

		for (const [other, key] of held.order.entries()) {
			const place = held.places.get(key);

			if (other === index || !place) continue;

			const middle = place.top + place.height / 2;
			const room = own.height + gap;
			const makesRoomBelow = other < index && own.top + moved < middle;
			const makesRoomAbove = other > index && own.top + own.height + moved > middle;
			let shift = 0;

			if (makesRoomBelow) shift = room;

			if (makesRoomAbove) shift = -room;

			if (shift === (shifts.get(key) ?? 0)) continue;

			shifts.set(key, shift);
			void goTo(key, shift);
		}
	};

	/** Scrolls while the pointer holds the row at an edge of what scrolls. */
	const followEdges = () => {
		const isAbove = edges !== undefined && pointer < edges.top + EDGE;
		const isBelow = edges !== undefined && pointer > edges.bottom - EDGE;

		if (!isAbove && !isBelow) return stopScrolling();

		scrolling ??= setInterval(() => {
			const step = edges && pointer < edges.top + EDGE ? -STEP : STEP;

			region?.scrollTo({ y: Math.max(0, offset + step), animated: false });
		}, STEP_MILLISECONDS);
	};

	const settle = async (place: number, isDone?: Promise<unknown>) => {
		const held = untracked(current);

		isHolding = false;
		stopScrolling();
		unbind();

		if (!held) return;

		await Promise.all([goTo(held.key, place), isDone]);

		if (untracked(drag) === held) drag.set(undefined);
	};

	/** Brings every row back. */
	const letGo = () => {
		for (const key of shifts.keys()) void goTo(key, 0);

		void settle(0);
	};

	const release = () => {
		const held = isHolding ? untracked(current) : undefined;

		releasedAt = Date.now();
		onRelease();

		if (!held) return;

		const index = held.order.indexOf(held.key);
		const passed = held.order.filter((key) => (shifts.get(key) ?? 0) !== 0);

		if (passed.length === 0) return letGo();

		const isDown = held.order.indexOf(passed[0]) > index;
		const distance = passed.reduce((sum, key) => sum + (held.places.get(key)?.height ?? 0) + gap, 0);
		const before = isDown ? held.order.at(held.order.indexOf(passed.at(-1) ?? "") + 1) : passed[0];

		void settle(isDown ? distance : -distance, onMove(held.key, before));
	};

	return {
		held: () => current()?.key,
		order: () => current()?.order ?? keys(),
		offset: offsetOf,
		place: (key, { origin, size }) => places.set(key, { top: origin.y, height: size.height }),

		take: (key, event) => {
			if (untracked(current) || untracked(keys).length < 2) return;

			onTake();
			isHolding = true;
			pointer = event.pageY;
			edges = undefined;
			drag.set({
				key,
				order: untracked(keys),
				places: new Map(places),
				from: event.pageY,
				scrolled: offset,
			});

			unbind = keymap.bind("escape", letGo, { when: "always" });

			void region?.measure().then((measured) => {
				if (measured)
					edges = {
						top: measured.pagePosition.y,
						bottom: measured.pagePosition.y + measured.bounds.size.height,
					};
			});
		},
		move: (event) => {
			if (!isHolding) return;

			pointer = event.pageY;
			follow();
			followEdges();
		},
		release,
		letGo,
		hasMoved: () => isHolding || Date.now() - releasedAt < PRESS_MILLISECONDS,
		setScroll: (element) => (region = element),
		scrolled: (next) => {
			offset = next;
			follow();
		},
	};
}
