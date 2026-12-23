import type { Glyph } from "@jade/icons";
import type { Component, ViewRef } from "nsh";

import { createRegistry } from "../registry";

/** A page of the settings, in the column of a desktop window and in the list of a phone. */
export type SettingsPage = {
	/** Unique among the pages. A link or a command opens the page by it. */
	readonly identifier: string;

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
	readonly settings: readonly Setting[];
};

/**
 * One setting. Jade draws its texts, and the page gives only the control. A setting that a plugin declares as data
 * (D-0085) has a title and a description too, and its type says which control it takes and whether that one is wide.
 */
export type Setting = {
	readonly title: () => string;

	/** What changes with it, in a sentence. */
	readonly description: () => string;

	/** The names of its options, when it has some, so that a search finds the setting by them. */
	readonly options?: () => readonly string[];

	readonly control: Component<SettingControlProperties>;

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
};

/**
 * The pages after those of the application itself. None is registered yet: the page Plugins of D-0107 comes with the
 * first host that has plugins to show, and holds the settings of each plugin, so a plugin adds no page here.
 */
export const settingsPageRegistry = createRegistry<SettingsPage>();
