import { afterEach, beforeEach, expect, test } from "bun:test";
import * as files from "node:fs";
import { join } from "node:path";

import { updateHost } from "./host";

let folder: string;
let stateDirectory: string;

beforeEach(() => {
	folder = files.mkdtempSync("/tmp/ja");
	stateDirectory = join(folder, "state");
	files.mkdirSync(join(folder, "Contents", "Helpers"), { recursive: true });
	files.mkdirSync(stateDirectory);
});

afterEach(() => {
	files.rmSync(folder, { recursive: true });
});

type Answer = { exitCode: number; message?: string };

/** A `jade` that notes how it was called, and answers each command as `answers` says. */
function install(answers: Record<string, Answer>) {
	const cases = Object.entries(answers).map(
		([command, { exitCode, message = "" }]) => `"${command}") printf '%s\\n' '${message}' >&2; exit ${exitCode} ;;`,
	);

	files.writeFileSync(
		join(folder, "Contents", "Helpers", "jade"),
		`#!/bin/sh
[ "$2 $3 $#" = "--state-directory ${stateDirectory} 3" ] || exit 9
echo "$1" >> "${folder}/calls"
case "$1" in
${cases.join("\n")}
*) exit 9 ;;
esac
`,
		{ mode: 0o755 },
	);
}

function calls(): string[] {
	return files.readFileSync(join(folder, "calls"), "utf8").trim().split("\n");
}

test("starts no host where none runs", () => {
	install({ status: { exitCode: 3 } });

	expect(updateHost(folder, stateDirectory)).toEqual({ kind: "noHost" });
	expect(calls()).toEqual(["status"]);
});

test("restarts the host when that ends no work", () => {
	install({ status: { exitCode: 0 }, restart: { exitCode: 0 } });

	expect(updateHost(folder, stateDirectory)).toEqual({ kind: "restarted" });
});

test("leaves a host that goes on alone, and says why in its words", () => {
	const message = "jade: 1 session works, so the host goes on.";
	install({ status: { exitCode: 0 }, restart: { exitCode: 4, message } });

	expect(updateHost(folder, stateDirectory)).toEqual({ kind: "goesOn", reason: message });
	expect(calls()).toEqual(["status", "restart"]);
});

test("never forces a host whose status it cannot read", () => {
	const message = "jade: the host goes on, because it did not say whether a session works: no common version.";
	install({ status: { exitCode: 1 }, restart: { exitCode: 4, message } });

	expect(updateHost(folder, stateDirectory)).toEqual({ kind: "goesOn", reason: message });
	expect(calls()).toEqual(["status", "restart"]);
});

test("fails when the new host does not start", () => {
	const message = "jade: the new host did not start";
	install({ status: { exitCode: 0 }, restart: { exitCode: 1, message } });

	expect(() => updateHost(folder, stateDirectory)).toThrow(message);
});
