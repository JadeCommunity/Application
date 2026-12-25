import { expect, test } from "nsh/test";

import { changeWidth, measureChange } from "../../src/components/molecules/step-details/change-size";

test("measures a change by its longest line, before or after", () => {
	expect(measureChange({ oldText: "a longer line\nb\n", newText: "c\n" })).toEqual({
		lines: 3,
		characters: 18,
		longest: 13,
		columns: 13,
		numberColumns: 2,
	});

	expect(measureChange({ newText: "" })).toMatchObject({ lines: 0, longest: 0 });
	expect(measureChange({ newText: "a\n".repeat(1200) }).numberColumns).toBe(4);
});

test("counts a tab up to its stop, and two columns for a character of Chinese or Japanese", () => {
	expect(measureChange({ newText: "\ta\tb" }).columns).toBe(9);
	expect(measureChange({ newText: "漢字かな" }).columns).toBe(8);
});

test("gives a wide change the room of its text, of both numbers and of the sign", () => {
	const size = measureChange({ newText: "x".repeat(1000) });

	// 1000 of the text, 2 for each number, 2 for the sign and 2 at the end.
	expect(changeWidth(size, 7)).toBe(1008 * 7 + 45);
});
