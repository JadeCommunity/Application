import type { CatalogueIcon, Glyph } from "@jade/icons";

// NSH takes only a relative path for a file that it does not put into the script.
import catalogue from "../../packages/icons/dist/catalogue.json?url";
import { createSearch, searchable } from "./search";

/** An icon that a person can choose, with the texts that a search looks in. */
export type FoundIcon = {
	name: string;
	glyph: Glyph;

	/** The name as a person reads it, such as `Square pen`. It is in English in every language. */
	title: string;
};

let loading: Promise<readonly CatalogueIcon[]> | undefined;

/** Every icon of Lucide. It is a file that nothing reads before a person can choose an icon. */
export function loadIcons(): Promise<readonly CatalogueIcon[]> {
	loading ??= fetch(catalogue)
		.then(async (response) => (await response.json()) as readonly CatalogueIcon[])
		.catch((cause: unknown) => {
			// The next one that asks tries again.
			loading = undefined;

			throw cause;
		});

	return loading;
}

function plain(name: string): string {
	return name.replaceAll("-", " ");
}

/** The name of an icon in words. */
export function titleIcon(name: string): string {
	const words = plain(name);

	return words.charAt(0).toUpperCase() + words.slice(1);
}

/**
 * The icons that hold every word of the search in a name or in the words that Lucide relates to them. The one with that
 * name comes first, also when it is a name of before, and then those whose name begins with the search, those that have it
 * in their name, those with a related word of that name, and the others. An empty search gives all of them.
 */
export function findIcons(icons: readonly CatalogueIcon[], search: string): FoundIcon[] {
	const query = plain(searchable(search)).trim();
	const isFound = createSearch(query);

	const rankOf = ({ names, words }: CatalogueIcon) => {
		const plainNames = names.map(plain);

		if (plainNames.includes(query)) return 0;

		if (plainNames.some((name) => name.startsWith(query))) return 1;

		if (plainNames.some(isFound)) return 2;

		if (` ${words} `.includes(` ${query} `)) return 3;

		return isFound([...plainNames, words].join(" ")) ? 4 : undefined;
	};

	const ranks: CatalogueIcon[][] = [[], [], [], [], []];

	for (const icon of icons) {
		const rank = rankOf(icon);

		if (rank !== undefined) ranks[rank].push(icon);
	}

	return ranks.flat().map(({ names: [name], glyph }) => ({ name, glyph, title: titleIcon(name) }));
}
