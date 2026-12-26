import type { ViewRef } from "nsh";

import { platform, signal } from "nsh";

/** Whether the system fades what scrolls under its bars and under what floats over it. NSH does it on iOS alone. */
export const HAS_SOFT_EDGES = platform.os === "ios";

/**
 * Lets what scrolls fade out softly at an edge, around a view that floats over it. Give that view what `over` returns as
 * its `ios`. Without such a view the system can take an opaque band with a line for the edge under a header.
 */
export function createSoftEdges() {
	const scrollView = signal<ViewRef>();

	return {
		/** Takes the element that scrolls. */
		keep: (element: ViewRef) => scrollView.set(element),

		over: (edge: "top" | "bottom") => {
			const element = scrollView();

			return HAS_SOFT_EDGES && element ? { scrollEdgeElement: { scrollView: element, edge } } : undefined;
		},
	};
}
