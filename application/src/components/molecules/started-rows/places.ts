import type { Session } from "../../../sessions/session";
import type { Accessor } from "nsh";

import { cleanup, computed, effect, linkedSignal, reduceMotion, untracked } from "nsh";

import { CLOSING_SECONDS } from "../../reveal";

/** A row, or what is left of one while its room closes. */
export type Place = { session: Session; isLeaving: boolean };

/**
 * The places of the rows. That of a row that went stays where it was until its motion is over, so that the rows under it
 * come up instead of jumping. At once for a person who asks for less motion.
 */
export function createPlaces(rows: Accessor<readonly Session[]>): Accessor<readonly Place[]> {
	let last: readonly Place[] = [];

	const places = linkedSignal((): readonly Place[] => {
		const now = rows().map((session): Place => ({ session, isLeaving: false }));

		return (last = reduceMotion() ? now : withLeaving(now, last));
	});

	const leaving = computed(() =>
		places()
			.flatMap(({ session, isLeaving }) => (isLeaving ? [session.identifier] : []))
			.join(" "),
	);

	effect(() => {
		if (leaving() === "") return;

		const timer = setTimeout(() => {
			last = untracked(places).filter(({ isLeaving }) => !isLeaving);
			places.set(last);
		}, 1000 * CLOSING_SECONDS);

		cleanup(() => clearTimeout(timer));
	});

	return places;
}

/** The rows of now, with each one that went under the one that it followed. */
export function withLeaving(now: readonly Place[], last: readonly Place[]): readonly Place[] {
	const places = [...now];
	const names = new Set(now.map(({ session }) => session.identifier));

	for (const [index, { session }] of last.entries()) {
		if (names.has(session.identifier)) continue;

		const before = last.at(index - 1)?.session.identifier;
		const place = index === 0 ? 0 : places.findIndex((each) => each.session.identifier === before) + 1;

		places.splice(place, 0, { session, isLeaving: true });
	}

	return places;
}
