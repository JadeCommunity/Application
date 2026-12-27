import type { JSX } from "nsh";

import { context } from "nsh";

/** A page that a view opens over itself. */
export type ViewPage = {
	title: string;

	/** Draws the page, which fills all of it and keeps what it holds clear of the header by itself. */
	content: () => JSX.Element;
};

/** Opens a page over a view, as a phone does. Without it, as on a desktop, a view shows all in its own place. */
export const ViewPagesContext = context<((page: ViewPage) => void) | undefined>(undefined);
