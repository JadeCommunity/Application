import type { Glyph } from "@jade/icons";
import type { Project } from "jade-client";
import type { Component, ViewRef } from "nsh";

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

/** What plugins add to the page of each project, such as the worktrees of git (T-0209). */
export const projectSectionRegistry =
	createRegistry<(project: Pick<Project, "identifier" | "name">) => SettingsSection>();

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
