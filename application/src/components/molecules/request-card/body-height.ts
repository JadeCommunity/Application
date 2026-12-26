import type { Bounds } from "nsh";

import { signal } from "nsh";

import { growing } from "../../text-size";

/** The least of a longer body that shows, in points, which is about one item. */
const SMALLEST = 40;

/** How much of an item shows at least, in points, so that its title can be read through the fade. */
const seen = () => growing(20) + 8;

/** From the top of a list to the middle of the last line over it: the space between both, and half of the line. */
const lastLine = () => 12 + growing(20) / 2;

/** The places of the items of a list in the body of a card. */
export type ItemPlaces = {
	/** The layout gave the list its place in the body, or an item its place in the list. */
	placeList: (bounds: Bounds) => void;
	placeItem: (key: string, bounds: Bounds) => void;

	/**
	 * How high a body of `content` points can be in a room of that many. When not all of it fits, it ends in the middle of
	 * an item, or of the text over the first one, so that the person sees that more follow. The body has `above` points over
	 * the part in which the list has its place.
	 */
	fit: (content: number, room: number, above?: number) => number;
};

export function createItemPlaces(): ItemPlaces {
	const listTop = signal(0);
	const items = signal<ReadonlyMap<string, Bounds>>(new Map());

	return {
		placeList: ({ origin }) => listTop.set(origin.y),
		placeItem: (key, bounds) => items.update((places) => new Map(places).set(key, bounds)),

		fit: (content, room, above = 0) => {
			if (content <= room) return content;

			const top = above + listTop();
			const middles = [...items().values()].map(
				({ origin, size }) => top + origin.y + Math.max(seen(), size.height / 2),
			);
			const fitting = [top - lastLine(), ...middles].filter((place) => place > 0 && place <= room);

			return Math.min(content, Math.max(SMALLEST, fitting.length > 0 ? Math.max(...fitting) : room));
		},
	};
}
