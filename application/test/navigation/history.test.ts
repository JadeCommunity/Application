import { signal } from "nsh";
import { describe, expect, test } from "nsh/test";

import { createHistory } from "../../src/navigation/history";

/** A history of letters, where the test says which of them are gone. */
function createLetters(...visited: string[]) {
	const gone = signal("");
	const history = createHistory<string>({
		exists: (letter) => !gone().includes(letter),
		isSame: (first, second) => first === second,
	});

	for (const letter of visited) history.visit(letter);

	return { ...history, gone, sides: () => [history.next("back"), history.next("forward")] };
}

describe("the history of a window", () => {
	test("goes back and forward through what opened, and nowhere past either end", () => {
		const { go, sides } = createLetters("a", "b", "c");

		expect(sides()).toEqual(["b", undefined]);
		expect([go("back"), go("back"), go("back")]).toEqual(["b", "a", undefined]);
		expect(sides()).toEqual([undefined, "b"]);
		expect([go("forward"), go("forward"), go("forward")]).toEqual(["b", "c", undefined]);
	});

	test("has nowhere to go before the second place", () => {
		expect(createLetters().sides()).toEqual([undefined, undefined]);
		expect(createLetters("a").sides()).toEqual([undefined, undefined]);
	});

	test("forgets what was forward once something else opens, and not when the same place does", () => {
		const { go, visit, sides } = createLetters("a", "b", "c");

		go("back");
		visit("b");
		expect(sides()).toEqual(["a", "c"]);

		visit("d");
		expect(sides()).toEqual(["b", undefined]);
	});

	test("takes one step for a place that opens twice in a row, and two for one that opens again later", () => {
		const { go } = createLetters("a", "a", "b", "a");

		expect([go("back"), go("back"), go("back")]).toEqual(["b", "a", undefined]);
	});

	test("passes over what is gone, and over the same place on its other side", () => {
		const { gone, go, sides } = createLetters("a", "b", "c", "b", "d");

		gone.set("d");
		expect([go("back"), ...sides()]).toEqual(["b", "c", undefined]);

		gone.set("cd");
		expect(sides()).toEqual(["a", undefined]);

		gone.set("");
		expect(sides()).toEqual(["c", "d"]);
	});

	test("goes up to a place with a step back when the person came from there, and otherwise with a new one", () => {
		const came = createLetters("a", "list", "item");
		came.returnTo("list");
		expect([came.current(), ...came.sides()]).toEqual(["list", "a", "item"]);

		const jumped = createLetters("list", "a", "item");
		jumped.returnTo("list");
		expect([jumped.current(), ...jumped.sides()]).toEqual(["list", "item", undefined]);
	});

	test("starts again with one place", () => {
		const { restart, current, sides } = createLetters("a", "b");

		restart("c");
		expect([current(), ...sides()]).toEqual(["c", undefined, undefined]);
	});

	test("follows a place that becomes another one", () => {
		const { go, replace, visit, sides } = createLetters("a", "draft", "b", "draft");

		replace("draft", "session");
		visit("session");
		expect([go("back"), go("back"), ...sides()]).toEqual(["b", "session", "a", "b"]);
	});
});
