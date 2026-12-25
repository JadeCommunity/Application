import { computed, signal } from "nsh";

export type Direction = "back" | "forward";

/** The places that a window showed, in their order, to go back to and forward again as in a browser. */
export type History<Place> = {
	/** The place where the person is, which is none before the first one opens. */
	current: () => Place | undefined;

	/** Where a step leads, past the places that are gone. Without one there is nowhere to go. */
	next: (direction: Direction) => Place | undefined;

	/**
	 * Keeps a place that opened as the one where the person is, in the place of those that were forward. The one where they
	 * are already is no step.
	 */
	visit: (place: Place) => void;

	/**
	 * The person goes up to a place that the one they are at came from, such as by a path. It is a step back when it is the
	 * last place, so that forward leads here again, and otherwise a visit.
	 */
	returnTo: (place: Place) => void;

	/** Forgets every place, and starts with another one. */
	restart: (place: Place) => void;

	/** A place became another one, such as a new session with its first message. */
	replace: (place: Place, by: Place) => void;

	/** Takes a step, and gives the place for the window to show. */
	go: (direction: Direction) => Place | undefined;
};

/** What the buttons, the keys, the mouse and the menu of a window need to take the person through its history. */
export type HistorySteps = {
	/** The title of the place that a step leads to, if there is one. */
	title: (direction: Direction) => string | undefined;

	/** Shows that place. The keyboard goes to what opens, unless it stays on the button that it pressed. */
	take: (direction: Direction, keepsKeyboard?: boolean) => void;
};

type HistoryOptions<Place> = {
	/** Whether a place is still there. What it reads makes `next` follow it. */
	exists: (place: Place) => boolean;

	isSame: (first: Place, second: Place) => boolean;
};

export function createHistory<Place>({ exists, isSame }: HistoryOptions<Place>): History<Place> {
	const visited = signal<{ places: readonly Place[]; current: number }>({ places: [], current: -1 });

	const find = (direction: Direction) => {
		const { places, current } = visited();
		const step = direction === "back" ? -1 : 1;

		for (let index = current + step; index in places; index += step)
			// Once what was between two visits of a place is gone, a step from one to the other would change nothing.
			if (exists(places[index]) && !isSame(places[index], places[current])) return index;

		return undefined;
	};

	const placeOf = (direction: Direction) => {
		const index = find(direction);

		return index === undefined ? undefined : visited().places[index];
	};
	const next = { back: computed(() => placeOf("back")), forward: computed(() => placeOf("forward")) };

	const visit = (place: Place) => {
		const { places, current } = visited();

		if (current >= 0 && isSame(place, places[current])) return;

		visited.set({ places: [...places.slice(0, current + 1), place], current: current + 1 });
	};

	const go = (direction: Direction) => {
		const index = find(direction);

		if (index === undefined) return undefined;

		const { places } = visited();
		visited.set({ places, current: index });

		return places[index];
	};

	return {
		current: () => visited().places[visited().current],
		next: (direction) => next[direction](),
		visit,
		returnTo: (place) => {
			const last = next.back();

			if (last === undefined || !isSame(last, place)) return visit(place);

			go("back");
		},
		restart: (place) => visited.set({ places: [place], current: 0 }),
		replace: (place, by) =>
			visited.update(({ places, current }) => ({
				places: places.map((candidate) => (isSame(candidate, place) ? by : candidate)),
				current,
			})),
		go,
	};
}
