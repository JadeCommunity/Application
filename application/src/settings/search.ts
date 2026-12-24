import type { Setting, SettingsLink, SettingsPage } from "./pages";

import { holdsWords, searchable } from "../search";

/**
 * The pages that hold every word of the search, in their order, also those that another page leads to. An empty search
 * gives the others.
 */
export function findPages(pages: readonly SettingsPage[], search: string): SettingsPage[] {
	if (search.trim() === "") return pages.filter((page) => page.parent === undefined);

	return pages.filter((page) => holdsWords(pageText(page), search));
}

/** What a search finds a page by: every text that it shows, its options included, and its other names. */
function pageText(page: SettingsPage): string {
	const texts = page.sections.flatMap((section) => [
		section.title(),
		...section.settings.flatMap((setting) => [setting.title(), setting.description(), ...optionsOf(setting)]),
	]);

	return searchable([page.title(), page.words?.() ?? "", ...texts].join(" "));
}

function optionsOf(setting: Setting | SettingsLink): readonly string[] {
	return "options" in setting ? (setting.options?.() ?? []) : [];
}
