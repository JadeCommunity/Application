import type { EmptyStateProperties } from "../components/molecules/empty-state";
import type { Glyph } from "@jade/icons";
import type { Component, JSX, ViewRef } from "nsh";

import { createRegistry } from "../registry";

/** A page of the settings, in the column of a desktop window and in the list of a phone. */
export type SettingsPage = {
	/** Unique among the pages. A link or a command opens the page by it. */
	readonly identifier: string;

	/**
	 * The identifier of the page that leads to this one, which its own begins with, as in `plugins/pi`. Only the search lists
	 * a page with a parent beside it.
	 */
	readonly parent?: string;

	readonly icon: Glyph;

	/** The title in the language that shows. It is called where it shows, so that it follows the language. */
	readonly title: () => string;

	/** Other names that a person may type to find the page, in one text. Nobody reads them. */
	readonly words?: () => string;

	readonly sections: readonly SettingsSection[];
};

/** The settings that a person looks for together. */
export type SettingsSection = {
	readonly title: () => string;

	/** What holds for all of them, or why there are none, under the title. */
	readonly description?: () => string;

	readonly settings: readonly (Setting | SettingsLink)[];

	/** What the section shows in the place of its settings while there is nothing to set. */
	readonly empty?: () => Omit<EmptyStateProperties, "place"> | undefined;
};

/** An item that opens another page, which names the one of the link as its parent. */
export type SettingsLink = {
	/** The identifier of that page. */
	readonly page: string;

	readonly title: () => string;
	readonly description: () => string;

	/** What stands before the title, such as a mark. */
	readonly mark?: Component;

	/** What the item shows under its texts. It takes no press, because the item is one button. */
	readonly details?: Component;

	/** What the details say, because a screen reader reads the item as one name. */
	readonly facts?: () => readonly string[];
};

/** One of several values, as a phone draws it: a menu in its row, or a page of its own with a check mark at the one taken. */
export type SettingChoice = {
	readonly options: () => readonly { value: string; title: string }[];
	readonly value: () => string;

	/** Draws what stands before the title of an option, such as its colors. With it the choice has a page. */
	readonly mark?: (value: string) => JSX.Element;

	readonly pick: (value: string) => void;

	/** Goes back to the default, while the value is another one. */
	readonly reset?: () => { label: string; run: () => void } | undefined;
};

/** A choice that a phone gives a page of its own, because it is more than a list, such as a grid with a search. */
export type SettingPage = {
	/** What it is set to, which its row says. */
	readonly value: () => string;

	/** Draws that beside the text, such as a mark. */
	readonly mark?: Component;

	/** What fills the page, and scrolls by itself. */
	readonly content: Component;
};

/** Something that a press does, as a phone draws it: a row with the text in the accent, or in red. */
export type SettingAction = {
	readonly label: () => string;
	readonly isRunning?: () => boolean;

	/** It takes something away, and asks before. */
	readonly isDestructive?: boolean;

	readonly run: () => void;
};

/**
 * One setting. Jade draws its texts, and the page gives only the control. A setting that a plugin declares as data
 * (D-0085) has a title and a description too, and its type says which control it takes and whether that one is wide.
 */
export type Setting = {
	/** What tells it from the others of its section, when they come and go. Its control stays while this does. */
	readonly key?: string;

	readonly title: () => string;

	/** What changes with it, in a sentence. */
	readonly description: () => string;

	/** The names of its options, when it has some, so that a search finds the setting by them. */
	readonly options?: () => readonly string[];

	/** Without one, the item only tells something. */
	readonly control?: Component<SettingControlProperties>;

	/** What a phone draws in the place of the control. It is made once, as the control is. */
	readonly choice?: (properties: Pick<SettingControlProperties, "onProblem">) => SettingChoice;
	readonly ownPage?: (properties: Pick<SettingControlProperties, "onProblem">) => SettingPage;
	readonly action?: (properties: Pick<SettingControlProperties, "onProblem">) => SettingAction;

	/** Whether the control is a list by itself on a phone, with the title over it. */
	readonly isList?: boolean;

	/** Whether the control stands under the title on a phone, such as a row of colors. */
	readonly isUnder?: boolean;

	/** Whether the control says by itself what it is on a phone, such as pictures, so that the title would say it twice. */
	readonly isPicture?: boolean;

	/** A short fact, which a phone has at the end of the line of the title, in the place of the description. */
	readonly value?: () => string;

	/** What the item shows under its texts, before its control. */
	readonly details?: Component;

	/** What is wrong with the value, until the control tells of another problem. */
	readonly problem?: () => string | undefined;

	/** Why the person cannot change it, or another fact about its value. */
	readonly note?: () => string | undefined;

	/**
	 * Whether the control always takes the whole width under the texts, for one that has more to show than a row has room
	 * for. The others stand beside the texts, and go under them in a narrow window and on a phone.
	 */
	readonly wide?: boolean;
};

/** What the row gives its control, which passes both on to the component that it draws. */
export type SettingControlProperties = {
	/** The title of the setting, for screen readers. */
	label: string;

	/** The text of the description, which screen readers read after the label. */
	describedBy?: ViewRef | null;

	/** Tells what is wrong with what the person entered, which the row shows, or that nothing is. */
	onProblem: (problem?: string) => void;
};

/**
 * The pages after those of the application itself. The page Plugins holds the settings of each plugin, so a plugin adds no
 * page here.
 */
export const settingsPageRegistry = createRegistry<SettingsPage>();

/** The page with that identifier. One that is gone, such as that of a removed project, gives the page that led to it. */
export function findPage(pages: readonly SettingsPage[], identifier: string | undefined): SettingsPage | undefined {
	if (identifier === undefined) return undefined;

	const parent = identifier.slice(0, Math.max(0, identifier.lastIndexOf("/")));

	return pages.find((page) => page.identifier === identifier) ?? findPage(pages, parent || undefined);
}

/** The pages that lead to a page, the first one first, and the page itself. Without the page there are none. */
export function pathTo(pages: readonly SettingsPage[], identifier: string | undefined): SettingsPage[] {
	const page = pages.find((candidate) => candidate.identifier === identifier);

	return page ? [...pathTo(pages, page.parent), page] : [];
}
