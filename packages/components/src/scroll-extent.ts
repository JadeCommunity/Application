import type { Size } from "nsh";

import { platform, signal } from "nsh";

export type ScrollAxis = "vertical" | "horizontal";

/** How long what scrolls is along its axis, and how much of it shows, in points. */
export function createScrollExtent(axis: ScrollAxis) {
	const content = signal(0);
	const viewport = signal(0);
	const along = ({ width, height }: Size) => (axis === "horizontal" ? width : height);

	return {
		content,
		viewport,

		/** Its `onLayout`, and that of its content or its `onContentSizeChange`, tell these. */
		setViewport: (size: Size) => viewport.set(along(size)),
		setContent: (size: Size) => content.set(along(size)),

		/**
		 * Its `scrollable`. On a phone NSH lets it follow a finger and bounce back also when all of it shows, and what is around
		 * it does not scroll then. A desktop does not do that. A view can rest at a part of a point.
		 */
		scrollable: () => (platform.desktop ? undefined : content() - viewport() >= 1),
	};
}
