import type { ModelGroup } from "../../../sessions/model-lines";
import type { ScrollEvent, ScrollRef } from "nsh";

import { platform, reduceMotion } from "nsh";

/** Where something is in what holds it, in points. */
export type Place = { top: number; height: number };

/** How far the list of the models scrolled, and what brings the lines of a group in sight as it opens. */
export function createListScroll(viewport: () => number) {
	let scroll: ScrollRef | undefined;
	let offset = 0;

	/** A group that has just opened. Its height comes with its layout. */
	let opening: string | undefined;

	const places = new Map<string, Place>();

	const scrollTo = (y: number, animated = false) => {
		offset = Math.max(0, y);
		scroll?.scrollTo({ y: offset, animated });
	};

	return {
		keep: (element: ScrollRef) => (scroll = element),
		follow: ({ offset: next }: ScrollEvent) => (offset = next.y),
		offset: () => offset,
		scrollTo,
		topOf: ({ identifier }: ModelGroup) => places.get(identifier)?.top ?? 0,

		/** The lines of a group that opens come in sight once it has its height. */
		expect: (identifier: string | undefined) => (opening = identifier),

		/** Tells where a group is, and whether the list scrolled for it. Its heading stays in sight, however long it is. */
		place: ({ identifier, isOpen }: ModelGroup, place: Place): boolean => {
			places.set(identifier, place);

			if (opening !== identifier || !isOpen) return false;

			opening = undefined;

			const end = place.top + place.height;

			if (end <= offset + viewport()) return false;

			// A finger sees where the list goes. Under a pointer it changes at once, as everything in the panel.
			scrollTo(Math.min(place.top, end - viewport()), !platform.desktop && !reduceMotion());

			return true;
		},
	};
}
