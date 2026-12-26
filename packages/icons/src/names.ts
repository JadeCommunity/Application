import type { Glyph } from "./glyph";

import { NAMES } from "./generated-names";

const found = new Map<string, Glyph | undefined>();

/**
 * The character of the icon with that name in Lucide, also when it is a name of before. Without one the font has no such
 * icon, as when a later version of Lucide took it out.
 *
 * The names are one text, and a look in it takes some microseconds. So the start of an application, which draws a few
 * icons by name, builds no table of all of them.
 */
export function findGlyph(name: string): Glyph | undefined {
	if (found.has(name)) return found.get(name);

	const start = `\n${name} `;
	const at = NAMES.indexOf(start);
	const glyph = at === -1 ? undefined : (NAMES.charAt(at + start.length) as Glyph);

	found.set(name, glyph);

	return glyph;
}
