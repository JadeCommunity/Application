import type { Accessor, GestureResponderEvent, ViewRef } from "nsh";

import { batch, effect, inputModality, reduceMotion, signal, untracked, windowSize } from "nsh";

import { fadeMilliseconds, springWidth } from "./motion";
import { PANEL_KEPT_WIDTH } from "./widths";

/**
 * How a side stands. A side that one of its buttons closes stays drawn while it goes: the panel moves over it, or with
 * less motion it fades where it is. Once closed it is hidden from the pointer, the keyboard and screen readers.
 */
export type SideState = "open" | "closing" | "closed";

type SideOptions = {
	/** Its name in the texts and in the tests. */
	name: "sidebar" | "viewPanel";

	/** The edge of the window that it stands at. */
	edge: "left" | "right";

	/** The width it first opens at. A double click on its edge returns it there. */
	firstWidth: number;

	/** How far the person can drag its edge. A drag past half of the minimum closes it. */
	minimumWidth: number;
	maximumWidth: number;

	/** The most that the window leaves to it, with everything beside it at its narrowest. */
	room: Accessor<number>;

	/**
	 * The width that the window leaves to it and the panel together, for a side that gets narrower before the panel does.
	 * Without it, the side keeps its width until the panel is at its narrowest.
	 */
	sharedWidth?: Accessor<number>;

	open: Accessor<boolean>;

	/** The person opens or closes it. */
	onOpenChange: (open: boolean) => void;
};

/** A part of the window beside the panel, that the person resizes, closes and opens. */
export type Side = SideOptions & {
	state: Accessor<SideState>;

	/** Whether the layout keeps its room. */
	takesRoom: Accessor<boolean>;

	/** Its width and the limits of that, for the group that lays it out. */
	layout: Accessor<{ size: number; minSize: number; maxSize: number }>;

	/** The width that it takes from the rest of the window, also during a drag. */
	takenWidth: Accessor<number>;

	/** The least width of its content. */
	contentWidth: Accessor<number>;

	/** How long what comes or goes with it fades. */
	fade: Accessor<{ transitionDuration: number }>;

	/** Gives the change that comes next, of its `open`, the time of a motion. */
	play: () => void;

	/** Takes the width that the person gave it with a drag or a screen reader. */
	resize: (width: number) => void;

	/** Makes it wider by so many points, or narrower, within its limits, and gives the width that it then has. */
	changeWidth: (by: number) => number;

	/** Takes the width that the layout gave it, which can be less in a narrow window. */
	measure: (width: number) => void;

	/** Whether the pointer holds the second press of a double click on its edge, so the group must not drag the edge. */
	doubleClicked: Accessor<boolean>;

	/** What the pointer does in the window. */
	press: (touch: GestureResponderEvent) => void;
	drag: (touch: GestureResponderEvent) => void;
	release: () => void;

	/** The button in it, which hides it, and the one in the panel, which shows it. */
	setHideButton: (element: ViewRef) => void;
	setShowButton: (element: ViewRef) => void;

	/** Where the keyboard is, as far as the side can lose it: in it, on the button that shows it or on neither. */
	setKeyboard: (place: "side" | "showButton" | undefined) => void;
};

// The room of a side that a drag closed, until the person lets go. The group takes the handle away from a panel of no
// width, and the drag ends with it. A tenth of a point keeps the handle, and nothing moves by it.
const HELD_WIDTH = 0.1;

// How far from the edge a press still takes it: the group's handle is a band of 9 points centered on the edge.
const EDGE_REACH = 4.5;

// The longest that a double click takes, as in macOS by default.
const DOUBLE_CLICK_MILLISECONDS = 500;

export function createSide(options: SideOptions): Side {
	const motion = signal<"opening" | "closing">();
	const state = (): SideState => {
		if (options.open()) return "open";

		return motion() === "closing" ? "closing" : "closed";
	};

	// The width that the person gave the side. A drag that closes it is no choice of a width, so it opens again as wide as
	// it was before.
	const width = signal(options.firstWidth);
	const measuredWidth = signal(options.firstWidth);
	const dragsEdge = signal(false);

	// With less motion a closing side keeps its room until its fade ends, so that the fade can be seen.
	const takesRoom = () => state() === "open" || (state() === "closing" && reduceMotion());

	const takenWidth = () => {
		if (!takesRoom()) return 0;

		return dragsEdge() ? measuredWidth() : width();
	};

	// What the panel keeps of the shared width. A drag that left it less than that chose so.
	const panelWidth = signal(PANEL_KEPT_WIDTH);

	const shownWidth = () => {
		if (!options.sharedWidth) return width();

		return Math.min(width(), Math.max(options.minimumWidth, options.sharedWidth() - panelWidth()));
	};

	// The group keeps the width of its own drags, and takes another one from here only as it changes. So a closed side has
	// none, and gets the width of the person as it opens.
	const layout = () => {
		if (takesRoom()) return { size: shownWidth(), minSize: options.minimumWidth, maxSize: options.maximumWidth };

		return dragsEdge() ? { size: shownWidth(), minSize: 0, maxSize: HELD_WIDTH } : { size: 0, minSize: 0, maxSize: 0 };
	};

	// Unless the side is open, its content keeps its width, so that nothing in it wraps or loses its place.
	const contentWidth = () => (state() === "open" ? 0 : measuredWidth());

	const fade = () => ({
		transitionDuration: motion() === (options.open() ? "opening" : "closing") ? fadeMilliseconds(options.open()) : 0,
	});

	let motions = 0;
	const play = () => {
		motions += 1;

		const current = motions;

		motion.set(options.open() ? "opening" : "closing");
		setTimeout(() => {
			if (current === motions) motion.set(undefined);
		}, fadeMilliseconds(options.open()));
	};

	const resize = (resized: number) => {
		if (state() !== "open") return;

		width.set(resized);

		if (options.sharedWidth)
			panelWidth.set(
				resized > options.minimumWidth ? Math.min(PANEL_KEPT_WIDTH, options.sharedWidth() - resized) : PANEL_KEPT_WIDTH,
			);
	};

	const changeWidth = (by: number) => {
		const current = measuredWidth();
		const most = Math.min(options.maximumWidth, options.room());
		const next = Math.max(options.minimumWidth, Math.min(most, current + by));

		// The person holds the edge, or it is at a limit. A narrow window can show less than the width that the side keeps.
		if (dragsEdge() || next === current) return current;

		springWidth(by > 0);
		batch(() => {
			resize(next);

			// The next step can come before the layout.
			measuredWidth.set(next);
		});

		return next;
	};

	const reset = () => {
		width.set(options.firstWidth);
		panelWidth.set(PANEL_KEPT_WIDTH);
	};

	const measure = (measured: number) => {
		if (measured >= options.minimumWidth) measuredWidth.set(measured);
	};

	// How far the pointer is from the edge of the window that the side stands at.
	const distance = (touch: GestureResponderEvent) =>
		options.edge === "left" ? touch.pageX : windowSize().width - touch.pageX;

	/** When and where the last press took the edge, unless a drag followed. */
	let click: { time: number; distance: number } | undefined;

	// The group begins a drag with each press on its handle, from the width at that moment. After a reset, that drag would
	// keep the handle at the old width, or bring that width back when the hand moves a little. So the group stops dragging
	// until the person lets go.
	const doubleClicked = signal(false);

	const press = (touch: GestureResponderEvent) => {
		const place = distance(touch);
		const takesEdge = state() === "open" && Math.abs(place - measuredWidth()) <= EDGE_REACH;

		if (takesEdge && click && touch.timestamp - click.time <= DOUBLE_CLICK_MILLISECONDS) {
			click = undefined;
			batch(() => {
				doubleClicked.set(true);
				reset();
			});

			return;
		}

		dragsEdge.set(takesEdge);
		click = takesEdge ? { time: touch.timestamp, distance: place } : undefined;
	};

	// The group moves the edge natively and reports only the end of a drag, so the side follows the pointer itself to
	// close as soon as it passes half of the minimum. Back over it in the same drag, the side is there again at its
	// minimum, and from there the group's edge follows the pointer as before.
	const drag = (touch: GestureResponderEvent) => {
		if (!dragsEdge()) return;

		const place = distance(touch);
		const open = place >= options.minimumWidth / 2;

		if (click && Math.abs(place - click.distance) > EDGE_REACH) click = undefined;

		if (open !== options.open()) options.onOpenChange(open);
	};

	const release = () => {
		dragsEdge.set(false);
		doubleClicked.set(false);
	};

	let hideButton: ViewRef | undefined;
	let showButton: ViewRef | undefined;
	let keyboard: "side" | "showButton" | undefined;
	let wasOpen = options.open();

	// Where the keyboard was goes away with the change, so it moves to the button that turns the change back. After a press
	// of the pointer the caret goes to the composer instead, which the owner of the side does.
	effect(() => {
		const open = options.open();

		if (open === wasOpen) return;

		wasOpen = open;

		if (keyboard === (open ? "showButton" : "side") && untracked(inputModality) !== "pointer")
			queueMicrotask(() => (open ? hideButton : showButton)?.focus());

		keyboard = undefined;
	});

	return {
		...options,
		state,
		takesRoom,
		takenWidth,
		layout,
		contentWidth,
		fade,
		play,
		resize,
		changeWidth,
		measure,
		doubleClicked,
		press,
		drag,
		release,
		setHideButton: (element) => (hideButton = element),
		setShowButton: (element) => (showButton = element),
		setKeyboard: (place) => (keyboard = place),
	};
}

/**
 * Opens or closes a side with a motion, as its buttons do. Everything else that opens or closes one is seen at once. The
 * width of the side springs and the panel follows it, and a press halfway turns the side back. In a narrow window the change can close the other side, which goes with it.
 */
export function moveSide(side: Side, open: boolean, sides: Side[]) {
	const openBefore = sides.filter((each) => each.open());

	springWidth(open);

	batch(() => {
		side.onOpenChange(open);

		const changed = sides.filter((each) => each.open() !== openBefore.includes(each));

		// With less motion a side keeps its room while it fades. One that makes room for another gives it at once, or the
		// panel would stand between both for that time.
		for (const each of changed) if (each === side || !reduceMotion()) each.play();
	});
}
