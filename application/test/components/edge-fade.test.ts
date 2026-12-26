import { maskOf } from "@jade/components/edge-fade";
import { expect, test } from "nsh/test";

const VIEW = { content: 300, viewport: 100 };

test("fades only an edge that has more behind it", () => {
	expect(maskOf("vertical", 16, { ...VIEW, content: 80, offset: 0 })).toBeUndefined();

	expect(maskOf("vertical", 16, { ...VIEW, offset: 0 })).toBe(
		"linear-gradient(to bottom, black 0px, black 0px, black 84px, transparent 100px)",
	);

	expect(maskOf("vertical", 16, { ...VIEW, offset: 100 })).toBe(
		"linear-gradient(to bottom, transparent 0px, black 16px, black 84px, transparent 100px)",
	);

	expect(maskOf("horizontal", 24, { ...VIEW, offset: 200 })).toBe(
		"linear-gradient(to right, transparent 0px, black 24px, black 100px, black 100px)",
	);
});

test("fades less while less is hidden, and nothing past the ends", () => {
	expect(maskOf("vertical", 16, { ...VIEW, offset: 195 })).toBe(
		"linear-gradient(to bottom, transparent 0px, black 16px, black 95px, transparent 100px)",
	);

	// A finger pulls the content past its start and its end.
	expect(maskOf("vertical", 16, { ...VIEW, offset: -40 })).toBe(maskOf("vertical", 16, { ...VIEW, offset: 0 }));
	expect(maskOf("vertical", 16, { ...VIEW, offset: 260 })).toBe(maskOf("vertical", 16, { ...VIEW, offset: 200 }));
});
