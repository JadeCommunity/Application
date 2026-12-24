import type { App, OpenOptions } from "nsh/test";

import { describe, expect, open, test } from "nsh/test";

import { ALMOST_FULL_PART, filledPart, isAlmostFull } from "../../src/sessions/usage";

const WINDOW: OpenOptions = { platform: "macos", width: 1200, height: 780 };

const RING = "id:contextRing";

const openWindow = (options: OpenOptions = {}) => open("./usages.tsx", { ...WINDOW, ...options });

/** What screen readers say of the ring, or nothing when there is none. */
function said(application: App): string | undefined {
	return application.accessibility(RING)?.label ?? undefined;
}

describe("the part of the context", () => {
	test("is what the context takes of its window, and never more than all of it", () => {
		expect(filledPart({ usedTokens: 50, contextWindow: 200 })).toBe(0.25);
		expect(filledPart({ usedTokens: 300, contextWindow: 200 })).toBe(1);
		expect(filledPart({ usedTokens: 0, contextWindow: 200 })).toBe(0);
	});

	test("is unknown without both numbers, or with a window of nothing", () => {
		for (const usage of [{}, { usedTokens: 5 }, { contextWindow: 200 }, { usedTokens: 5, contextWindow: 0 }])
			expect([filledPart(usage), isAlmostFull(usage)]).toEqual([undefined, false]);
	});

	test("is almost full from its limit on", () => {
		const contextWindow = 1000;
		const limit = ALMOST_FULL_PART * contextWindow;

		expect(isAlmostFull({ usedTokens: limit - 1, contextWindow })).toBe(false);
		expect(isAlmostFull({ usedTokens: limit, contextWindow })).toBe(true);
	});
});

test("says how full the context is and what the session cost, and follows both", async () => {
	const application = await openWindow();
	expect(said(application)).toBe("Context 5% full, Tokens: 10K of 200K, Session cost: $0.04");

	const cost = { amount: 1.5, currency: "USD" };
	await application.host.send("usage", { usedTokens: 199_900, contextWindow: 200_000, cost });
	expect(said(application)).toBe("Context almost full, 99%, Tokens: 200K of 200K, Session cost: $1.50");

	// The agent compacted the context.
	await application.host.send("usage", { usedTokens: 21_000, contextWindow: 200_000, cost });
	expect(said(application)).toBe("Context 10% full, Tokens: 21K of 200K, Session cost: $1.50");
});

test("writes the numbers as Portuguese does", async () => {
	const application = await openWindow({ locale: "pt-BR" });
	const plain = (text: string | undefined) => text?.replaceAll(/\s/g, " ");

	expect(plain(said(application))).toBe("Contexto 5% cheio, Tokens: 10 mil de 200 mil, Custo da sessão: US$ 0,04");
});

test("says what it knows when the agent does not say all, and shows nothing when it says nothing", async () => {
	const application = await openWindow();

	for (const [title, text] of [
		["Unknown window", "Tokens in the context: 12K"],
		["Unknown tokens", "Tokens that the context holds: 200K"],
		["Cost alone", "Session cost: $0.004"],
		["Without usage", undefined],
	]) {
		await application.press(`text:${title} >> nth=0`);
		expect([title, said(application)]).toEqual([title, text]);
	}

	// A new session used nothing yet.
	await application.press("text:Changing >> nth=0");
	expect(application.count(RING)).toBe(1);
	await application.keyboard.press("mod+n");
	expect(application.count(RING)).toBe(0);
});

test("writes a cost in what is no currency with the name that the agent gives it", async () => {
	const application = await openWindow();

	await application.host.send("usage", { cost: { amount: 12, currency: "credits" } });
	expect(said(application)).toBe("Session cost: 12 credits");
});

for (const [width, height] of [
	[1200, 780],
	[720, 480],
])
	test(`keeps the ring beside the button of the panel, and whole beside a long title, at ${width} by ${height}`, async () => {
		const application = await openWindow({ width, height });
		await application.press("text:/^A title that is much longer/ >> nth=0");

		const frame = (selector: string) => {
			const found = application.layout(selector);

			if (!found) throw new Error(`${selector} is not there`);

			return { start: found.x, end: found.x + found.width, clipped: found.clipped };
		};

		const button = frame("label:Show the panel");
		expect(frame(RING)).toMatchObject({ end: button.start - 8, clipped: false });

		await application.press("label:Show the panel");

		// The button is gone, and the ring is still the last thing in the header.
		const header = frame("id:panelHeader");
		expect(frame(RING).clipped).toBe(false);
		expect(header.end - frame(RING).end).toBeLessThanOrEqual(16);
		expect(frame(RING).start).toBeGreaterThan(header.start);
	});
