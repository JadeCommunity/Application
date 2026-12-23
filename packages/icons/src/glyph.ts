declare const glyph: unique symbol;

/** The character that draws an icon in Lucide's font, which the package exports as `@jade/icons/lucide.woff2`. */
export type Glyph = string & { readonly [glyph]: true };
