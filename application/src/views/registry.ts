import type { Registry } from "../registry";
import type { Session } from "../sessions/session";
import type { Glyph } from "@jade/icons";
import type { JSX } from "nsh";

import { untracked } from "nsh";

import { createRegistry } from "../registry";

export type SessionViewProperties = {
	/** The session that the tab belongs to. It follows the session as that changes. */
	session: Session;

	/** Whether the person can see it now, and not another tab, another session or a closed panel. */
	isShown: boolean;
};

/** What a view has to say before it opens. */
export type ViewStatus = {
	/** A few words in the language that shows, such as how many sessions work. */
	readonly text: string;

	/** Whether something in it waits for the person. */
	readonly isWaiting?: boolean;
};

/** Something that the panel shows beside a conversation, such as files or a browser. */
export type SessionView = {
	/** Unique among the views, such as `files`. A tab finds its view by it, also after a plugin registers it again. */
	readonly identifier: string;

	readonly icon: Glyph;

	/** The title in the language that shows. It is called where it shows, so that it follows the language. */
	readonly title: () => string;

	/**
	 * Draws the view for a session. It runs once for each tab, so two tabs of one view have a state each. What it draws
	 * stays until the tab closes or the view goes away, also while another tab, another session or a new one is in front.
	 */
	readonly content: (properties: SessionViewProperties) => JSX.Element;

	/** What is worth a word about it for a session. A phone lists the views, and says it under the title. */
	readonly status?: (session: Session) => ViewStatus | undefined;

	/** Whether a session offers it. Without this every session does. */
	readonly isFor?: (session: Session) => boolean;

	/**
	 * It scrolls as a whole, so on a phone it goes on under the header and the lower edge of its page, and keeps the start and
	 * the end of what it holds clear of both. Another view stands between them.
	 */
	readonly fillsPage?: boolean;

	/** There is one tab of it at most, because two would show the same. Opening it again brings that to the front. */
	readonly isSingle?: boolean;
};

const views = createRegistry<SessionView>();

/**
 * Every view that the panel can open: the sessions that one started, and later those of plugins (M-0002). The tabs
 * of a view that goes away stay, and say so. A view whose identifier another one has is refused with an error.
 */
export const viewRegistry: Registry<SessionView> = {
	...views,
	register: (view) => {
		if (untracked(views.entries).some((other) => other.identifier === view.identifier))
			throw new Error(`There is already a view ${view.identifier}.`);

		return views.register(view);
	},
};
