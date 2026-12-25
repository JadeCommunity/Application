import { expect, test } from "nsh/test";

import { createItemPlaces } from "../../src/components/molecules/request-card/body-height";

test("gives a short body no more height than it has, however tight the room is", () => {
	const { fit } = createItemPlaces();

	// A command of one line.
	for (const room of [-20, 0, 20, 35, 36, 200]) expect([room, fit(36, room)]).toEqual([room, 36]);
});

test("gives a longer body its room, and never less than about one item", () => {
	const { fit } = createItemPlaces();

	expect([200, 120, 40, 10].map((room) => fit(150, room))).toEqual([150, 120, 40, 40]);
});
