import type { Theme, ThemeKind } from "./theme";

import { createRegistry } from "../registry";
import { bundledThemes } from "./bundled";
import { refusedTokens } from "./theme";

/** A theme that a person can choose. */
export type InstalledTheme = {
	/** What a choice keeps: the identifier of the plugin, a slash and the path of the theme's file in it (D-0122). */
	readonly identifier: string;

	readonly theme: Theme;
};

/** The themes of plugins besides those that come with the application. None registers one before M-0002. */
export const themeRegistry = createRegistry<InstalledTheme>();

/** The themes of a kind that the application can draw, with the default one first. */
export function installedThemes(kind: ThemeKind): InstalledTheme[] {
	const others = themeRegistry
		.entries()
		.filter(({ theme }) => theme.kind === kind && refusedTokens(theme).length === 0);

	return [...bundledThemes[kind], ...others];
}

/** The theme with that identifier, or the default one of the kind when no installed theme has it. */
export function findTheme(kind: ThemeKind, identifier?: string): InstalledTheme {
	const themes = installedThemes(kind);

	return themes.find((installed) => installed.identifier === identifier) ?? themes[0];
}
