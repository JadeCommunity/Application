import type { ChangedContentOutcome, View, ViewsChanges } from "jade-client";

import { expect, test } from "nsh/test";

import { createFileReader } from "../../src/changes/file-reader";
import { measurePatch } from "../../src/changes/patch";
import { applyViewsChanges, marksOf, NO_VIEWS } from "../../src/changes/views";
import { longPatch } from "./samples";

const done = (patch: string): ChangedContentOutcome => ({ kind: "done", content: { type: "patch", patch } });

test("takes the marks of the first plugin that has some, while its view is there", () => {
	const view = (plugin: string, kind: View["kind"] = "changes"): View => ({ plugin, kind, name: plugin });
	const marks = (plugin: string, linesAdded?: number) => ({
		plugin,
		session: "s-1",
		marks: linesAdded === undefined ? undefined : { linesAdded, linesRemoved: 0 },
	});
	const after = (...changes: ViewsChanges[]) => changes.reduce(applyViewsChanges, NO_VIEWS);

	const both: ViewsChanges = {
		views: [view("git"), view("other"), view("notes", "unknown kind")],
		marks: [marks("other", 2), marks("git", 1)],
	};

	expect(after(both).plugins).toEqual(["git", "other"]);
	expect(marksOf(after(both), "s-1")?.linesAdded).toBe(1);
	expect(marksOf(after(both, { marks: [marks("git")] }), "s-1")?.linesAdded).toBe(2);
	expect(marksOf(after(both, { views: [], marks: [] }), "s-1")).toBeUndefined();
	expect(marksOf(after(both), "s-2")).toBeUndefined();
});

test("measures the lines of a patch and not its header", () => {
	expect(measurePatch(longPatch(1200))).toMatchObject({ lines: 1200, numberColumns: 4 });
	expect(measurePatch("similarity index 100%\nrename from a\nrename to b\n").lines).toBe(0);

	// A removed line that begins with two dashes looks like a header.
	expect(measurePatch("--- a/x\n+++ b/x\n@@ -98,2 +98,1 @@ fn main()\n--- old\n x\n")).toMatchObject({
		lines: 2,
		numberColumns: 2,
	});
});

test("reads one file after the other, each that waits once", async () => {
	const reader = createFileReader();
	const asked: string[] = [];
	const answers: ((outcome: ChangedContentOutcome) => void)[] = [];

	const ask = (name: string) => () => {
		asked.push(name);

		return new Promise<ChangedContentOutcome>((resolve) => answers.push(resolve));
	};

	const answer = async (outcome: ChangedContentOutcome) => {
		answers.shift()?.(outcome);
		await new Promise((resolve) => setTimeout(resolve, 0));
	};

	reader.read("a", ask("a"));
	reader.read("b", ask("b"));
	reader.read("b", ask("b again"));
	expect(asked).toEqual(["a"]);

	await answer(done("one"));
	expect(asked).toEqual(["a", "b again"]);
	expect(reader.of("a")).toEqual({ content: { type: "patch", patch: "one" } });

	// What is there stays while a newer one fails.
	reader.read("a", ask("a later"));
	await answer(done("two"));
	await answer({ kind: "failed", failure: { reason: "hostAway" } });
	expect(reader.of("a")).toEqual({ content: { type: "patch", patch: "one" }, failure: { reason: "hostAway" } });
});

test("keeps nothing of a file that was closed while its change was on its way", async () => {
	const reader = createFileReader();
	let answer: (outcome: ChangedContentOutcome) => void = () => {};

	reader.read("a", () => new Promise((resolve) => (answer = resolve)));
	reader.forget("a");
	answer(done("one"));
	await new Promise((resolve) => setTimeout(resolve, 0));
	expect(reader.of("a")).toBeUndefined();
});
