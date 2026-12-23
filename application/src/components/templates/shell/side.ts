import type { Accessor, GestureResponderEvent } from "nsh";

import { batch, LayoutAnimation, reduceMotion, signal, windowSize } from "nsh";

import { CLOSING_SECONDS, fadeMilliseconds, OPENING_SECONDS, spring } from "./motion";

/**
 * How a side stands. A side that closes stays drawn while it goes: it slides away, or with less motion it fades where it
 * is. Once closed it is hidden from the pointer, the keyboard and screen readers.
 */
export type SideState = "open" | "closing" | "closed";

type SideOptions = {
	/** The edge of the window that it stands at. */
	edge: "left" | "right";

	/** The width it first opens at. A double click on its edge returns it there. */
	firstWidth: number;

	/** How far the person can drag its edge. A drag past half of the minimum closes it. */
	minimumWidth: number;
	maximumWidth: number;

	open: Accessor<boolean>;

	/** The person opens or closes it. */
	onOpenChange: (open: boolean) => void;
};

/** A panel beside the conversation, at one edge of the window, that the person resizes, closes and opens. */
export type Side = {
	state: Accessor<SideState>;

	/** Whether the layout keeps its room. */
	takesRoom: Accessor<boolean>;

	/** The limits of its room for the group that lays it out. */
	minimumWidth: Accessor<number>;
	maximumWidth: Accessor<number>;

	/** The least width of its content. */
	contentWidth: Accessor<number>;

	/** How long what comes or goes with it fades. */
	fade: Accessor<{ transitionDuration: number }>;

	/** Opens or closes it, with its motion. A change of `open` from elsewhere has none. */
	move: (open: boolean) => void;

	/** Takes the width that the layout gave it. */
	measure: (width: number) => void;

	/** What the pointer does in the window. */
	press: (touch: GestureResponderEvent) => void;
	drag: (touch: GestureResponderEvent) => void;
	release: () => void;
};

// The room of a side that a drag closed, until the person lets go. The group takes the handle away from a panel of no
// width, and the drag ends with it. A tenth of a point keeps the handle, and nothing moves by it.
const HELD_WIDTH = 0.1;

// How far from the edge a press still takes it: the group's handle is a band of 9 points centered on the edge.
const EDGE_REACH = 4.5;

export function createSide(options: SideOptions): Side {
	const closing = signal(false);
	const state = (): SideState => {
		if (options.open()) return "open";

		return closing() ? "closing" : "closed";
	};

	// The width of the open side, as the layout last gave it.
	const width = signal(options.firstWidth);
	const dragsEdge = signal(false);
	let motions = 0;

	// With less motion a closing side keeps its room until its fade ends, so that the fade can be seen.
	const takesRoom = () => state() === "open" || (state() === "closing" && reduceMotion());
	const minimumWidth = () => (takesRoom() ? options.minimumWidth : 0);
	const maximumWidth = () => {
		if (takesRoom()) return options.maximumWidth;

		return dragsEdge() ? HELD_WIDTH : 0;
	};

	// Unless the side is open, its content keeps its width, so that nothing in it wraps as it closes. A drag closes it
	// from its minimum.
	const contentWidth = () => {
		if (state() === "open") return 0;

		return dragsEdge() ? options.minimumWidth : width();
	};

	// The side's width springs and the conversation follows it. A new motion starts from where the last one left the
	// frames, so a press halfway turns the side back. The person's drags move the width without any of this.
	const move = (open: boolean) => {
		motions += 1;

		const motion = motions;
		const finish = () => {
			if (motion === motions) closing.set(false);
		};
		const change = () => {
			batch(() => {
				closing.set(!open);
				options.onOpenChange(open);
			});
		};

		if (reduceMotion()) {
			change();

			if (!open) setTimeout(finish, fadeMilliseconds(open));

			return;
		}

		const seconds = open ? OPENING_SECONDS : CLOSING_SECONDS;

		LayoutAnimation.configureNext({ duration: seconds * 1000, update: spring(seconds) }, finish);
		change();
	};

	const measure = (measured: number) => {
		if (measured >= options.minimumWidth) width.set(measured);
	};

	// How far the pointer is from the edge of the window that the side stands at.
	const distance = (touch: GestureResponderEvent) =>
		options.edge === "left" ? touch.pageX : windowSize().width - touch.pageX;

	const press = (touch: GestureResponderEvent) => {
		dragsEdge.set(state() === "open" && Math.abs(distance(touch) - width()) <= EDGE_REACH);
	};

	// The group moves the edge natively and reports only the end of a drag, so the side follows the pointer itself to
	// close as soon as it passes half of the minimum. Back over it in the same drag, the side opens again at its minimum,
	// and from there the group's edge follows the pointer as before.
	const drag = (touch: GestureResponderEvent) => {
		if (!dragsEdge()) return;

		const open = distance(touch) >= options.minimumWidth / 2;

		if (open !== (state() === "open")) move(open);
	};

	const release = () => {
		// A side that a drag closed opens again at its minimum.
		if (dragsEdge() && state() !== "open") width.set(options.minimumWidth);

		dragsEdge.set(false);
	};

	const fade = () => ({ transitionDuration: fadeMilliseconds(state() === "open") });

	return { state, takesRoom, minimumWidth, maximumWidth, contentWidth, fade, move, measure, press, drag, release };
}
