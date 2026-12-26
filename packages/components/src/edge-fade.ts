import type { ScrollAxis } from "./scroll-extent";
import type { Point } from "nsh";

import { computed, platform, signal } from "nsh";

import { createScrollExtent } from "./scroll-extent";

/**
 * NSH hides all that a `Scroll` or a `List` with `fadingEdgeLength` holds from screen readers on iOS (0.11.0). A mask looks
 * the same and hides nothing. The other systems tell all of it, and keep the fade of NSH, which leaves the indicator whole.
 */
const NEEDS_MASK = platform.os === "ios";

type Extent = {
	/** How long what scrolls is, and how much of it shows, in points. */
	content: number;
	viewport: number;

	offset: number;
};

/** The mask that fades an edge over `length` points, or over less while less is behind it. */
export function maskOf(axis: ScrollAxis, length: number, { content, viewport, offset }: Extent): string | undefined {
	const fadeOver = (hidden: number) => Math.round(Math.min(length, Math.max(0, hidden)));
	const [before, after] = [fadeOver(offset), fadeOver(content - viewport - offset)];

	if (before === 0 && after === 0) return undefined;

	const [first, last] = [before, after].map((fade) => (fade > 0 ? "transparent" : "black"));
	const direction = axis === "horizontal" ? "right" : "bottom";

	return `linear-gradient(to ${direction}, ${first} 0px, black ${before}px, black ${viewport - after}px, ${last} ${viewport}px)`;
}

/** Fades the edges of what scrolls where more is behind them. Give the element all of it. */
export function createEdgeFade(axis: ScrollAxis, length: number) {
	const { content, viewport, ...extent } = createScrollExtent(axis);
	const offset = signal(0);

	// A mask is a text, so the view hears of a scroll only near an edge.
	const mask = computed(() => maskOf(axis, length, { content: content(), viewport: viewport(), offset: offset() }));

	return {
		...extent,

		/** Its `fadingEdgeLength`. */
		length: NEEDS_MASK ? undefined : length,

		/** The `maskImage` of its style. */
		mask: () => (NEEDS_MASK ? mask() : undefined),

		/** Its `onScroll` tells this. */
		scrolled: ({ x, y }: Point) => {
			if (NEEDS_MASK) offset.set(axis === "horizontal" ? x : y);
		},
	};
}
