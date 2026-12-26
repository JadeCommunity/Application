import type { Accessor } from "nsh";

import { computed } from "nsh";

/** What `find` finds. Once that is gone it stays as it was, for the moment until its row goes too. */
export function follow<Found>(find: () => Found | undefined, first: Found): Accessor<Found> {
	let last = first;

	return computed(() => {
		last = find() ?? last;

		return last;
	});
}
