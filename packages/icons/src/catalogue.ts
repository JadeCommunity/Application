import type { Glyph } from "./glyph";

/** An icon of Lucide, as `@jade/icons/catalogue.json` has every one that a person can choose, by their names. */
export type CatalogueIcon = {
	/** Its name of today, such as `house`, and then those of before, such as `home`. */
	readonly names: readonly [string, ...string[]];

	readonly glyph: Glyph;

	/** The words that Lucide relates to it, in English, in one text. */
	readonly words: string;
};
