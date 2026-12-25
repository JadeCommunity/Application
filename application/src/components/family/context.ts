import type { Family } from "../../sessions/family";
import type { SessionRequests } from "../../sessions/requests";
import type { Session } from "../../sessions/session";
import type { Accessor, JSX } from "nsh";

import { context } from "nsh";

/** The places that can show the sessions that a session started: under it in the list, on its composer, or beside it. */
export const WAYS = ["list", "composer", "panel"] as const;

export type Way = (typeof WAYS)[number];

/** The place that shows them now. */
export const WayContext = context<Accessor<Way>>(() => "list");

/** What every place reads and does with the sessions that a session started. */
export type FamilyTools = {
	way: Accessor<Way>;

	/** By the identifier of the session that started them. */
	families: Accessor<ReadonlyMap<string, Family>>;

	find: (session: string | undefined) => Session | undefined;

	/** Whether the rows under a session show in the list, the rows of the card on its composer, and the finished ones. */
	isListOpen: (parent: string) => boolean;
	setListOpen: (parent: string, open: boolean) => void;
	isCardOpen: (parent: string) => boolean;
	setCardOpen: (parent: string, open: boolean) => void;
	isFinishedOpen: (parent: string) => boolean;
	setFinishedOpen: (parent: string, open: boolean) => void;

	/** The session that the panel shows whole beside the one that started it. */
	beside: (parent: string) => string | undefined;
	showBeside: (parent: string, session: string | undefined) => void;

	/** Opens a session in the middle of the window. */
	open: (session: string) => void;

	/** Ends the turn of a session. */
	stop: (session: string) => void;

	/** Ends the turn of a session, and those of all that it started. */
	stopAll: (parent: string) => void;

	requestsOf: (session: string) => SessionRequests;

	/** What a session itself cost, in dollars, as its agent says it. */
	costOf: (session: string) => number;

	/** The conversation of a session, for a place beside the one that is open. */
	draw: (session: Session) => JSX.Element;
};

const EMPTY: ReadonlyMap<string, Family> = new Map();
const nothing = () => {};

/** A place without an application around it, such as a list in a test, whose sessions started no others. */
const WITHOUT_FAMILIES: FamilyTools = {
	way: () => "list",
	families: () => EMPTY,
	find: () => undefined,
	isListOpen: () => false,
	setListOpen: nothing,
	isCardOpen: () => false,
	setCardOpen: nothing,
	isFinishedOpen: () => false,
	setFinishedOpen: nothing,
	beside: () => undefined,
	showBeside: nothing,
	open: nothing,
	stop: nothing,
	stopAll: nothing,
	requestsOf: () => {
		throw new Error("No session started another one here.");
	},
	costOf: () => 0,
	draw: () => undefined,
};

export const FamilyToolsContext = context<FamilyTools>(WITHOUT_FAMILIES);
