import type { CardParts } from "../../src/components/molecules/request-card/room";

import { expect, test } from "nsh/test";

import { divideRoom, endOfSeen } from "../../src/components/molecules/request-card/room";

/** A command of one line with two short answers, and no words of the agent. */
const SMALL: CardParts = { note: 0, title: 20, body: 36, seen: 48, foot: 28, leastAnswers: 44, isPermission: true };

/** Each part can have any of these heights, up to far more than a window has. */
const HEIGHTS = { note: [0, 20], title: [20, 60, 100, 4000], body: [36, 84, 110, 9000], foot: [28, 64, 3000] };

const ALL = HEIGHTS.note.flatMap((note) =>
	HEIGHTS.title.flatMap((title) =>
		HEIGHTS.body.flatMap((body) =>
			HEIGHTS.foot.flatMap((foot) =>
				[true, false].map((isPermission): CardParts => ({
					note,
					title,
					body,
					seen: 84,
					foot,
					leastAnswers: 44,
					isPermission,
				})),
			),
		),
	),
);

/** How high the card is with what it got, in points: its parts, with the space around and between them. */
function heightOf(
	{ note, title }: CardParts,
	{ titleLines, body, foot, goesOn }: ReturnType<typeof divideRoom>,
): number {
	return 30 + (note > 0 ? note + 12 : 0) + Math.min(title, titleLines * 20) + 12 + body + (goesOn ? 20 : 0) + 12 + foot;
}

test("shows all of a small request as it is", () => {
	expect(divideRoom(400, SMALL)).toMatchObject({ isTitleCut: false, goesOn: false, foot: 28, fits: true, need: 138 });
});

test("keeps the start of what the person allows, whatever stands around it", () => {
	for (const parts of ALL.filter(({ isPermission }) => isPermission)) {
		for (let room = 0; room <= 1400; room += 7) {
			const divided = divideRoom(room, parts);

			if (!divided.fits) continue;

			const least = Math.min(parts.body, parts.seen);

			expect({ parts, room, shows: divided.body >= least }).toEqual({ parts, room, shows: true });
			expect({ parts, room, answers: divided.foot >= Math.min(parts.foot, 28) }).toEqual({
				parts,
				room,
				answers: true,
			});

			expect({ parts, room, isInside: heightOf(parts, divided) <= room + 0.5 }).toEqual({
				parts,
				room,
				isInside: true,
			});
		}
	}
});

test("has room for that with the height that it needs, which is the same in every room", () => {
	for (const parts of ALL) {
		const { need } = divideRoom(1000, parts);

		expect({ parts, need: divideRoom(0, parts).need, fits: divideRoom(need, parts).fits }).toEqual({
			parts,
			need,
			fits: true,
		});
	}
});

test("cuts the title and scrolls the answers before what the person allows", () => {
	const long = { ...SMALL, title: 4000, body: 9000, seen: 84, foot: 3000 };

	expect(divideRoom(240, long)).toMatchObject({ titleLines: 1, isTitleCut: true, body: 84, fits: true });
	expect(divideRoom(200, long)).toMatchObject({ fits: false });

	// With more room, it goes to the title up to three lines, and then to the answers and the body.
	expect(divideRoom(300, long)).toMatchObject({ titleLines: 3 });
	expect(divideRoom(900, long)).toMatchObject({ titleLines: 3, foot: 450 });
});

test("shows a title in full where the rest of the card fits under it", () => {
	expect(divideRoom(220, { ...SMALL, title: 100 })).toMatchObject({ titleLines: 5, isTitleCut: false });
	expect(divideRoom(210, { ...SMALL, title: 100 })).toMatchObject({ isTitleCut: true });
	expect(divideRoom(900, { ...SMALL, title: 120 })).toMatchObject({ titleLines: 3, isTitleCut: true });
});

test("asks for the first part that goes with a short command, and not for that of a long one", () => {
	const place = (y: number, height: number) => ({ origin: { x: 0, y }, size: { width: 300, height } });

	expect(endOfSeen(undefined, undefined)).toBe(84);
	expect(endOfSeen(place(0, 36), undefined)).toBe(48);
	expect(endOfSeen(place(52, 236), place(300, 500))).toBe(136);
	expect(endOfSeen(place(52, 36), place(100, 500))).toBe(184);
	expect(endOfSeen(place(0, 36), place(48, 28))).toBe(88);
});
