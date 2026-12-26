import type { Glyph } from "@jade/icons";
import type { JSX } from "nsh";

/** What a person can do about it. */
export type EmptyAction = { label: string; glyph: Glyph; symbol: string; run: () => void };

export type EmptyStateProperties = {
	/** What it is about. */
	glyph: Glyph;

	/** What is not there, and why, or what comes here. */
	title: string;
	text?: string;

	/** Something went wrong, or is on its way. Without one, all is well. */
	tone?: "fault" | "working";

	/** What came before it and is there, and what comes once it is there too. */
	before?: readonly string[];
	after?: readonly string[];

	/** The next step first. */
	actions?: readonly EmptyAction[];

	/** Where it stands: alone in a page, in a list, or in a section of a page. */
	place: "page" | "list" | "section";

	/** More to tell, such as what each agent needs. */
	children?: JSX.Element;
};
