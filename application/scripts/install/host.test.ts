import type { Server } from "node:net";

import { afterEach, beforeEach, expect, test } from "bun:test";
import * as files from "node:fs";
import { join } from "node:path";

import { updateHost } from "./host";
import { GREETING, list, serve } from "./older-host.testing";

let folder: string;
let stateDirectory: string;
let server: Server | undefined;

beforeEach(() => {
	folder = files.mkdtempSync("/tmp/ja");
	stateDirectory = join(folder, "state");
	files.mkdirSync(join(folder, "Contents", "Helpers"), { recursive: true });
	files.mkdirSync(stateDirectory);
});

afterEach(() => {
	server?.close();
	server = undefined;
	files.rmSync(folder, { recursive: true });
});

type Answer = { exitCode: number; output?: string; message?: string };

const CURRENT = JSON.stringify({ sessions: { working: 0, waitingForPerson: 0, starting: 0 } });
const OLDER = JSON.stringify({ version: "0.1.0" });

/** A `jade` that notes how it was called, and answers each command as `answers` says. */
function install(answers: Record<string, Answer>) {
	const cases = Object.entries(answers).map(
		([command, { exitCode, output = "", message = "" }]) =>
			`"${command}") printf '%s' '${output}'; printf '%s\\n' '${message}' >&2; exit ${exitCode} ;;`,
	);

	files.writeFileSync(
		join(folder, "Contents", "Helpers", "jade"),
		`#!/bin/sh
[ "$2 $3" = "--state-directory ${stateDirectory}" ] || exit 9
command="$1"
shift 3
[ $# = 0 ] || command="$command $1"
echo "$command" >> "${folder}/calls"
case "$command" in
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

test("starts no host where none runs", async () => {
	install({ "status --json": { exitCode: 3 } });

	expect(await updateHost(folder, stateDirectory)).toEqual({ kind: "noHost" });
	expect(calls()).toEqual(["status --json"]);
});

test("restarts the host when that ends no work", async () => {
	install({ "status --json": { exitCode: 0, output: CURRENT }, restart: { exitCode: 0 } });

	expect(await updateHost(folder, stateDirectory)).toEqual({ kind: "restarted" });
});

test("leaves a host that goes on alone, and says why in its words", async () => {
	const message = "jade: 1 session works, so the host goes on.";
	install({ "status --json": { exitCode: 0, output: CURRENT }, restart: { exitCode: 4, message } });

	expect(await updateHost(folder, stateDirectory)).toEqual({ kind: "goesOn", reason: message });
	expect(calls()).toEqual(["status --json", "restart"]);
});

test("never forces a host whose status it cannot read", async () => {
	const message = "jade: the host goes on, because it did not say whether a session works: no common version.";
	install({ "status --json": { exitCode: 1 }, restart: { exitCode: 4, message } });

	expect(await updateHost(folder, stateDirectory)).toEqual({ kind: "goesOn", reason: message });
	expect(calls()).toEqual(["status --json", "restart"]);
});

test("forces an older host only when none of its sessions works", async () => {
	install({
		"status --json": { exitCode: 0, output: OLDER },
		restart: { exitCode: 4 },
		"restart --force": { exitCode: 0 },
	});

	server = await serve(stateDirectory, GREETING, list("active", "working"), GREETING, list("active", "settled"));

	const reason = "a session works, and a restart would end its agent";
	expect(await updateHost(folder, stateDirectory)).toEqual({ kind: "goesOn", reason });
	expect(calls()).toEqual(["status --json", "restart"]);

	expect(await updateHost(folder, stateDirectory)).toEqual({ kind: "restarted" });
	expect(calls().at(-1)).toBe("restart --force");
});

test("does not force an older host that does not say what its sessions do", async () => {
	install({ "status --json": { exitCode: 0, output: OLDER }, restart: { exitCode: 4 } });
	server = await serve(stateDirectory, GREETING);

	expect(await updateHost(folder, stateDirectory)).toMatchObject({ kind: "goesOn" });
	expect(calls()).toEqual(["status --json", "restart"]);
});

test("fails when the new host does not start", async () => {
	const message = "jade: the new host did not start";
	install({ "status --json": { exitCode: 0, output: CURRENT }, restart: { exitCode: 1, message } });

	await expect(updateHost(folder, stateDirectory)).rejects.toThrow(message);
});
