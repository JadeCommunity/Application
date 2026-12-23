import type { Glyph } from "@jade/icons";
import type { JSX } from "nsh";

import { createRegistry } from "../registry";

/** A page of the settings, in the column of a desktop window and in the list of a phone. */
export type SettingsPage = {
	/** Unique among the pages. A link or a command opens the page by it. */
	readonly identifier: string;

	readonly icon: Glyph;

	/** The title in the language that shows. It is called where it shows, so that it follows the language. */
	readonly title: () => string;

	readonly content: () => JSX.Element;
};

/**
 * The pages after those of the application itself. None is registered yet: the page Plugins of D-0107 comes with the
 * first host that has plugins to show, and holds the settings of each plugin, so a plugin adds no page here.
 */
export const settingsPageRegistry = createRegistry<SettingsPage>();
