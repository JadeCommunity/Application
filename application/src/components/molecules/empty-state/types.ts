import type { Glyph } from "@jade/icons";
import type { JSX } from "nsh";

/** What a person can do about it. */
export type EmptyAction = {
	/** What tells it from the others, and names it in the tests. */
	name: string;

	label: string;

	/** Its icon on a phone, as the symbol of iOS and as the one for elsewhere. */
	symbol: string;
	glyph: Glyph;

	run: () => void;
};

export type EmptyStateProperties = {
	/** What it is about. */
	glyph: Glyph;

	/** What is not there, and why, or what comes here. */
	title: string;
	text?: string;

	/** Something went wrong, or is on its way. Without one, all is well. */
	tone?: "fault" | "working";

	/** The next step first. */
	actions?: readonly EmptyAction[];

	/**
	 * Where it stands: in the middle of a page that has nothing else, in a list, or in a section of a page. A list of a phone
	 * is a page.
	 */
	place: "page" | "list" | "section";

	/** Leaves the sign out, where the room is low. A narrow place does that by itself. */
	withoutSign?: boolean;

	testID?: string;

	/** More to tell, such as what each agent needs. It is one block in the middle, whose own lines start at its left. */
	children?: JSX.Element;
};
