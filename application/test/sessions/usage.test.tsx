import type { ContextPart, Unknown } from "jade-client";
import type { App, OpenOptions } from "nsh/test";

import { describe, expect, open, test } from "nsh/test";

import { formatPercentage, formatPreciseCount, formatShare } from "../../src/sessions/format";
import { ALMOST_FULL_PART, contextParts, describeEstimate, filledPart, isAlmostFull } from "../../src/sessions/usage";

const WINDOW: OpenOptions = { platform: "macos", width: 1200, height: 780 };

const RING = "id:contextRing";
const CARD = "id:contextCard";

/** A tooltip that comes under the pointer is there after this. */
const REST = 1200;

/** The tooltip and the card are gone this long after what takes them away. They fade for 100 ms. */
const FADE = 150;

const openWindow = (options: OpenOptions = {}) => open("./usages.tsx", { ...WINDOW, ...options });

/** What screen readers say of the ring after what its press does, or nothing when there is none. */
function said(application: App): string | undefined {
	const label = application.accessibility(RING)?.label ?? undefined;

	return label?.replace(/^(Show the context and the cost|Mostrar o contexto e o custo)\. /, "");
}

/** The texts of the card that the ring opens, which come last on the screen. There is none while it is closed. */
function card(application: App): string[] {
	const texts = application.texts();
	const start = texts.findIndex((text) => /^(Context|Session cost)/.test(text));

	return start === -1 ? [] : texts.slice(start);
}

function part(kind: ContextPart["kind"], tokens: number, more: Partial<ContextPart> = {}): ContextPart {
	return { kind, tokens, estimated: true, ...more };
}

/** What screen readers hear of the card, line by line. */
function heard(application: App): (string | undefined)[] {
	const lines = application.accessibility(CARD)?.children ?? [];

	return lines.map(({ label }) => label?.replaceAll(/\s/g, " "));
}

describe("the parts of the context", () => {
	test("have their share of what is in use, in the order of the agent", () => {
		const parts = [part("messages", 30), part("skills", 10), part("other", 60, { name: "Memories" })];

		expect(contextParts({ parts }).map(({ kind, name, share }) => [kind, name, share])).toEqual([
			["messages", "Messages", 0.3],
			["skills", "Skills", 0.1],
			["other", "Memories", 0.6],
		]);
	});

	test("are among the others when only a newer host has their kind", () => {
		const parts = [part("memories" as Unknown, 5, { name: "Memories" }), part("rules" as Unknown, 5)];

		expect(contextParts({ parts }).map(({ key, kind, name }) => [key, kind, name])).toEqual([
			["other/0", "other", "Memories"],
			["other/1", "other", "Other"],
		]);
	});

	test("leave out one without tokens, and have a name when the agent gives none", () => {
		const parts = [part("skills", 0), part("other", 5), part("other", 5, { name: "Memories" })];
		const shown = contextParts({ parts });

		expect(shown.map(({ name }) => name)).toEqual(["Other", "Memories"]);
		expect(new Set(shown.map(({ key }) => key)).size).toBe(2);
		expect([contextParts({}), contextParts({ parts: [part("skills", 0)] })]).toEqual([[], []]);
	});

	test("say whether all of them or some are estimates", () => {
		const counted = part("skills", 5, { estimated: false });

		expect(describeEstimate({ parts: [part("messages", 5), part("toolUses", 5)] })).toBe("The parts are estimates");
		expect(describeEstimate({ parts: [part("messages", 5), counted] })).toBe("Some parts are estimates");
		expect([describeEstimate({ parts: [counted] }), describeEstimate({})]).toEqual([undefined, undefined]);
	});

	test("have numbers with one decimal, and one that is there is never nothing", () => {
		expect([21, 4200, 50_600, 108_000, 1_260_000].map(formatPreciseCount)).toEqual([
			"21",
			"4.2K",
			"50.6K",
			"108K",
			"1.3M",
		]);

		expect([0.049, 0.5, 1, 0.0004].map(formatShare)).toEqual(["4.9%", "50.0%", "100.0%", "<0.1%"]);
	});
});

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

	test("is a whole percentage that rounds down, and never nothing while something is in it", () => {
		expect([0, 0.000_001, 0.0094, 0.01, 0.059, 0.999, 1].map(formatPercentage)).toEqual([
			"0%",
			"<1%",
			"<1%",
			"1%",
			"5%",
			"99%",
			"100%",
		]);
	});

	test("is each whole percentage from its first token on, and the one before until then", () => {
		const window = 200_000;

		for (let percentage = 2; percentage <= 100; percentage += 1) {
			const first = (percentage * window) / 100;
			const shown = [first - 1, first].map((usedTokens) => formatPercentage(usedTokens / window));

			expect(shown).toEqual([`${percentage - 1}%`, `${percentage}%`]);
		}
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

for (const [locale, small, empty, card] of [
	["en-US", "Context <1% full", "Context 0% full", "9.4K of 1M · <1%"],
	["pt-BR", "Contexto <1% cheio", "Contexto 0% cheio", "9,4 mil de 1 mi · <1%"],
])
	test(`says that a small part of a large window is under one percent, in ${locale}`, async () => {
		const application = await openWindow({ locale });
		const plain = (text: string) => text.replaceAll(/\s/g, " ");

		await application.press(RING);
		await application.host.send("usage", { usedTokens: 9400, contextWindow: 1_000_000 });
		expect(plain(said(application) ?? "")).toContain(small);
		expect(application.texts().map(plain)).toContain(card);

		await application.host.send("usage", { usedTokens: 0, contextWindow: 1_000_000 });
		expect(plain(said(application) ?? "")).toContain(empty);
	});

test("writes the numbers as Portuguese does", async () => {
	const application = await openWindow({ locale: "pt-BR" });
	const plain = (text: string | undefined) => text?.replaceAll(/\s/g, " ");

	expect(plain(said(application))).toBe("Contexto 5% cheio, Tokens: 10 mil de 200 mil, Custo da sessão: US$ 0,04");

	await application.press(RING);
	const texts = application.texts().map(plain);
	expect(texts.slice(texts.indexOf("Contexto"))).toEqual([
		"Contexto",
		"10 mil de 200 mil · 5%",
		"Custo da sessão",
		"US$ 0,04",
	]);
});

test("says under the pointer how full the context is, and never over the card or as that closes", async () => {
	const application = await openWindow();
	const hints = () => application.texts().filter((text) => /^Context (\d+% full|almost full, |size)/.test(text));
	const change = (usedTokens: number) => application.host.send("usage", { usedTokens, contextWindow: 200_000 });

	await application.hover(RING);
	await application.wait(REST);
	expect(hints()).toEqual(["Context 5% full"]);

	// The numbers change all through a turn, and the tooltip stays and follows them.
	await change(190_000);
	await application.wait(REST);
	expect(hints()).toEqual(["Context almost full, 95%"]);

	for (const close of [() => application.press(RING), () => application.keyboard.press("escape")]) {
		await application.press(RING);
		await application.wait(REST);
		expect([application.count(CARD), hints()]).toEqual([1, []]);

		// The pointer goes over the card and back, which is no reason to say it again.
		await application.hover(CARD);
		await application.hover(RING);
		await change(188_000);
		await application.wait(REST);
		expect(hints()).toEqual([]);

		await close();
		await change(190_000);
		await application.wait(REST);
		expect([application.count(CARD), hints()]).toEqual([0, []]);
	}

	await application.hover("label:Prompt");
	await application.wait(REST);
	await application.hover(RING);
	await application.wait(REST);
	expect(hints()).toEqual(["Context almost full, 95%"]);
});

test("opens a card with a press and never under the pointer, and the card follows the numbers", async () => {
	const application = await openWindow({ clock: {} });
	const button = () => application.accessibility(RING);

	await application.hover(RING);
	await application.wait(REST);
	expect([application.count(CARD), application.shows("Tokens: 10K of 200K")]).toEqual([0, false]);
	expect(button()).toMatchObject({ role: "button", expanded: false });
	expect(button()?.label).toMatch(/^Show the context and the cost\. Context 5% full/);

	await application.press(RING);
	await application.wait(FADE);
	expect(card(application)).toEqual(["Context", "10K of 200K · 5%", "Session cost", "$0.04"]);
	expect(button()).toMatchObject({ expanded: true });

	const cost = { amount: 1.5, currency: "USD" };
	await application.host.send("usage", { usedTokens: 190_000, contextWindow: 200_000, cost });
	expect(card(application)).toEqual(["Context almost full", "190K of 200K · 95%", "Session cost", "$1.50"]);

	// The card belongs to the session that shows.
	await application.press("text:Unknown window >> nth=0");
	await application.wait(FADE);
	expect(card(application)).toEqual([]);
});

test("shows what fills the context between the context and the cost, and follows it", async () => {
	const application = await openWindow();
	const usage = { usedTokens: 20_000, contextWindow: 200_000, cost: { amount: 1.5, currency: "USD" } };
	const parts = [part("systemPrompt", 4000), part("messages", 15_990), part("skills", 10)];

	await application.press(RING);
	expect(heard(application)).toEqual(["Context 5% full, Tokens: 10K of 200K", "Session cost: $0.04"]);

	await application.host.send("usage", { ...usage, parts });
	expect(card(application).slice(-12)).toEqual([
		"System prompt",
		"4K",
		"20.0%",
		"Messages",
		"16K",
		"80.0%",
		"Skills",
		"10",
		"<0.1%",
		"The parts are estimates",
		"Session cost",
		"$1.50",
	]);

	// The bar says nothing that the rows do not.
	expect(heard(application)).toEqual([
		"Context 10% full, Tokens: 20K of 200K",
		"System prompt. Tokens: 4K, 20.0%",
		"Messages. Tokens: 16K, 80.0%",
		"Skills. Tokens: 10, <0.1%",
		"Session cost: $1.50",
	]);

	// The agent compacted the context.
	await application.host.send("usage", { ...usage, usedTokens: 5000, parts: [part("systemPrompt", 5000)] });
	expect(heard(application)).toEqual([
		"Context 2% full, Tokens: 5K of 200K",
		"System prompt. Tokens: 5K, 100.0%",
		"Session cost: $1.50",
	]);
});

test("gives each part of the bar the room of its tokens, and a very small one no more than it needs", async () => {
	const application = await openWindow();
	const parts = [part("systemPrompt", 1), part("messages", 30_000), part("toolUses", 10_000), part("skills", 2)];

	await application.host.send("usage", { usedTokens: 40_003, contextWindow: 200_000, parts });
	await application.press(RING);

	const bar = application.layout("id:contextBar");
	const widths = parts.map((_, index) => application.layout(`id:contextSegment >> nth=${index}`)?.width ?? 0);
	const room = (bar?.width ?? 0) - 3 * 2 - 2 * 3;

	expect([widths[0], widths[3]]).toEqual([3, 3]);
	expect(Math.abs(widths[1] - 0.75 * room)).toBeLessThanOrEqual(1);
	expect(Math.abs(widths[2] - 0.25 * room)).toBeLessThanOrEqual(1);
});

test("names the parts in Portuguese, and one that it does not know as its agent does", async () => {
	const application = await openWindow({ locale: "pt-BR" });
	const parts = [part("toolUses", 50_600), part("other", 35_400, { name: "Custom agents", estimated: false })];

	await application.host.send("usage", { usedTokens: 86_000, contextWindow: 200_000, parts });
	await application.press(RING);

	expect(heard(application)).toEqual([
		"Contexto 43% cheio, Tokens: 86 mil de 200 mil",
		"Uso de ferramentas. Tokens: 50,6 mil, 58,8%",
		"Custom agents. Tokens: 35,4 mil, 41,2%",
	]);

	expect(application.texts()).toContain("Algumas partes são estimativas");
});

test("closes the card with a second press and Escape, which leave the keyboard on the ring, and with a press elsewhere", async () => {
	const application = await openWindow();
	const opens = () => application.waitUntil(() => card(application).length === 4);
	const closes = () => application.waitUntil(() => card(application).length === 0);

	for (const close of [() => application.press(RING), () => application.keyboard.press("escape")]) {
		await application.press(RING);
		await opens();
		await close();
		await closes();

		await application.keyboard.press("space");
		await opens();
		await application.keyboard.press("space");
		await closes();
	}

	// The caret is where that press put it.
	await application.press(RING);
	await opens();
	await application.press("label:Prompt");
	await closes();
	await application.keyboard.press("a");
	expect(application.value("label:Prompt")).toBe("a");
});

test("says what it knows when the agent does not say all, and shows nothing when it says nothing", async () => {
	const application = await openWindow({ clock: {} });

	for (const [title, text, lines] of [
		["Unknown window", "Tokens in the context: 12K", ["Context", "Tokens: 12K"]],
		["Unknown tokens", "Tokens that the context holds: 200K", ["Context", "Holds 200K tokens"]],
		["Cost alone", "Session cost: $0.004", ["Session cost", "$0.004"]],
	] as const) {
		await application.press(`text:${title} >> nth=0`);
		expect([title, said(application)]).toEqual([title, text]);

		await application.hover(RING);
		await application.waitFor("text:Context size not known");

		// The tooltip goes as the card opens.
		await application.press(RING);
		await application.wait(FADE);
		expect([title, card(application)]).toEqual([title, lines]);
	}

	await application.press("text:Without usage >> nth=0");
	await application.wait(FADE);
	expect([said(application), card(application)]).toEqual([undefined, []]);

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
