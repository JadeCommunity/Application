import type { SettingsPage } from "./pages";

import { holdsWords, searchable } from "../search";

/** The pages that hold every word of the search, in their order. An empty search keeps all of them. */
export function findPages(pages: readonly SettingsPage[], search: string): SettingsPage[] {
	return pages.filter((page) => holdsWords(pageText(page), search));
}

/** What a search finds a page by: every text that it shows, its options included, and its other names. */
function pageText(page: SettingsPage): string {
	const texts = page.sections.flatMap((section) => [
		section.title(),
		...section.settings.flatMap((setting) => [setting.title(), setting.description(), ...(setting.options?.() ?? [])]),
	]);

	return searchable([page.title(), page.words?.() ?? "", ...texts].join(" "));
}
