import type { Step } from "../../src/sessions/transcript";
import type { ToolCall, ToolCallCategory } from "jade-client";

import { setLocale } from "nsh/i18n";
import { describe, expect, test } from "nsh/test";

import { summarizeRun } from "../../src/components/molecules/step-run/summary";
import { readBranches, readStepRows, startBefore, startOf } from "../../src/sessions/step-rows";

const change = { type: "diff", identifier: "change", path: "one.ts", newText: "new" } as const;

function call(identifier: string, changes: Partial<ToolCall> = {}, paths: readonly string[] = []): Step {
	return {
		kind: "toolCall",
		key: identifier,
		changes: paths.map((path) => ({ ...change, path })),
		call: {
			identifier,
			title: identifier,
			category: "read",
			status: "completed",
			content: [],
			locations: [],
			...changes,
		},
	};
}

const script = (changes: Partial<ToolCall> = {}, paths?: readonly string[]) =>
	call("script", { category: "runTools", ...changes }, paths);

const inside = (parent: string, identifier: string, changes?: Partial<ToolCall>) =>
	call(identifier, { parent, ...changes });

const calls = (count: number) => Array.from({ length: count }, (_, index) => call(`${index}`));

/** The lines of a run, each with a dash for every level that it goes in. */
const draw = (steps: readonly Step[]) =>
	readStepRows(steps).map(({ step, depth }) => `${"-".repeat(depth)}${step.key}`);

describe("the lines of a run", () => {
	test("have what ran in a step one level deeper, to any depth", () => {
		const steps = [
			call("a"),
			call("agent", { category: "other" }),
			inside("agent", "b"),
			inside("agent", "script", { category: "runTools" }),
			inside("script", "c"),
			inside("script", "d"),
			inside("agent", "e"),
			call("f"),
		];

		expect(draw(steps)).toEqual(["a", "agent", "-b", "-script", "--c", "--d", "-e", "f"]);
		expect(readStepRows(steps).map(({ count }) => count)).toEqual([0, 3, 0, 2, 0, 0, 0, 0]);
	});

	test("have the only tool of a script in its place, but not that of another agent", () => {
		expect(draw([script(), inside("script", "a"), call("b")])).toEqual(["a", "b"]);
		expect(draw([call("agent"), inside("agent", "a")])).toEqual(["agent", "-a"]);
	});

	test("have a script that failed by itself, changed a file or ran nothing", () => {
		expect(draw([script({ status: "failed" }), inside("script", "a")])).toEqual(["script", "-a"]);
		expect(draw([script({ status: "failed" }), inside("script", "a", { status: "failed" })])).toEqual(["a"]);
		expect(draw([script({}, ["one.ts"]), inside("script", "a")])).toEqual(["script", "-a"]);
		expect(draw([script(), call("a")])).toEqual(["script", "a"]);
	});

	test("have a step whose parent is not in the run at the first level", () => {
		expect(draw([inside("elsewhere", "a")])).toEqual(["a"]);
	});
});

describe("an open run", () => {
	/** The lines from a step on, and a bar for each level whose rail goes on under them. */
	const show = (steps: readonly Step[], first: string) =>
		readBranches(readStepRows(steps), first).map(
			({ step, goesOn }) => `${goesOn.map((isOn) => (isOn ? "|" : ".")).join("")} ${step.key}`,
		);

	test("begins with all of a short run, and with the last lines of a long one", () => {
		expect(["1", "12", "13", "40"].map((count) => startOf(readStepRows(calls(Number(count)))))).toEqual([
			"0",
			"0",
			"5",
			"32",
		]);
	});

	test("begins with all of a script when its lines have room, and in the middle of a longer one", () => {
		const run = (count: number) => [
			...calls(20),
			script(),
			...Array.from({ length: count }, (_, index) => inside("script", `tool-${index}`)),
		];

		expect([9, 11, 12].map((count) => startOf(readStepRows(run(count))))).toEqual(["script", "script", "tool-4"]);
	});

	test("brings 30 earlier lines with a press, and all of them when few would be left", () => {
		const rows = readStepRows(calls(100));

		expect(["92", "62", "41", "40", "5"].map((first) => startBefore(rows, first))).toEqual([
			"62",
			"32",
			"11",
			"0",
			"0",
		]);
	});

	test("has rails that end at the last line of each level", () => {
		const steps = [call("a"), call("agent"), inside("agent", "b"), inside("agent", "c"), call("d")];

		expect(show(steps, "a")).toEqual(["| a", "| agent", "|| b", "|. c", ". d"]);
	});

	test("has what its first line stands in, and the last three failures before it", () => {
		const failed = (identifier: string) => call(identifier, { status: "failed" });
		const steps = [
			...["f1", "f2", "f3", "f4"].map(failed),
			call("a"),
			call("agent"),
			inside("agent", "b"),
			inside("agent", "c"),
		];

		expect(show(steps, "c")).toEqual(["| f2", "| f3", "| f4", ". agent", ".. c"]);
	});

	test("begins at the start when its first line is gone", () => {
		expect(show(calls(2), "gone")).toEqual(["| 0", ". 1"]);
	});
});

describe("what a run did", () => {
	const summarize = (steps: readonly Step[]) => summarizeRun(readStepRows(steps)).text;
	const of = (category: ToolCallCategory, identifier: string, changes?: Partial<ToolCall>) =>
		call(identifier, { category, ...changes });

	const steps = [
		of("execute", "a"),
		of("execute", "b", { status: "failed" }),
		of("read", "c", { locations: ["one.ts"] }),
		of("read", "d", { locations: ["one.ts"] }),
		of("read", "e"),
		call("f", { category: "edit", locations: ["/project/one.ts"] }, ["one.ts"]),
		of("search", "g"),
		of("other", "agent"),
		inside("agent", "h", { category: "fetch" }),
	];

	test("is a sentence in both languages, where a file counts once", () => {
		setLocale("en");
		expect(summarize(steps)).toBe(
			"Ran 2 commands, read 2 files, changed 1 file, searched once, used 1 tool, used 1 subagent",
		);

		setLocale("pt-BR");
		expect(summarize(steps)).toBe(
			"Rodou 2 comandos, leu 2 arquivos, alterou 1 arquivo, fez 1 busca, usou 1 ferramenta, usou 1 subagente",
		);

		setLocale("en");
	});

	test("has nothing that runs, waits or was not done", () => {
		const states = (["running", "pending", "cancelled"] as const).map((status) => of("execute", status, { status }));

		expect(summarize([of("execute", "a"), ...states])).toBe("Ran 1 command");
	});

	test("is the time of its thoughts when it did nothing else", () => {
		const thought = (key: string, milliseconds?: number): Step => ({ kind: "thinking", key, text: "Hm", milliseconds });

		expect(summarize([thought("a", 4000), thought("b", 3000)])).toBe("Thought for 7 s");
		expect(summarize([thought("a")])).toBe("Thought");
	});
});
