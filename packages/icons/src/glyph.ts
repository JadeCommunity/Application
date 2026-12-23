declare const glyph: unique symbol;

/** The character that draws an icon in Lucide's font, which the build copies to `application/assets/fonts`. */
export type Glyph = string & { readonly [glyph]: true };
