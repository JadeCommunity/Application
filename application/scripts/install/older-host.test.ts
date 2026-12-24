import type { Server } from "node:net";

import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";

import { findObstacle, readHostWork } from "./older-host";
import { GREETING, list, serve } from "./older-host.testing";

let stateDirectory: string;
let server: Server | undefined;

beforeEach(() => {
	// The path of a socket has at most 104 bytes on macOS, and the folder of the system for such files is longer.
	stateDirectory = mkdtempSync("/tmp/ja");
});

afterEach(() => {
	server?.close();
	server = undefined;
	rmSync(stateDirectory, { recursive: true });
});

test("finds no host without a socket", async () => {
	expect(await readHostWork(stateDirectory)).toEqual({ kind: "noHost" });
});

test("counts the sessions that work", async () => {
	server = await serve(stateDirectory, GREETING, list("active", "working", "settled", "working"));

	expect(await readHostWork(stateDirectory)).toEqual({ kind: "running", workingSessions: 2 });
});

test("finds no work in sessions without a turn", async () => {
	server = await serve(stateDirectory, GREETING, list("active", "settled"));

	expect(await readHostWork(stateDirectory)).toEqual({ kind: "running", workingSessions: 0 });
});

test("takes a state that it does not know for work", async () => {
	server = await serve(stateDirectory, GREETING, list("active", "paused"));

	expect(await readHostWork(stateDirectory)).toEqual({ kind: "running", workingSessions: 1 });
});

test.each([
	["refuses the versions", [JSON.stringify({ jsonrpc: "2.0", id: 1, error: { code: 1, message: "no version" } })]],
	["does not know the list", [GREETING, JSON.stringify({ jsonrpc: "2.0", id: 2, error: { code: 2, message: "no" } })]],
	["answers in another form", [GREETING, JSON.stringify({ jsonrpc: "2.0", id: 2, result: {} })]],
	["goes away", [GREETING]],
	["answers no JSON", ["hello"]],
])("does not know the work of a host that %s", async (_, answers) => {
	server = await serve(stateDirectory, ...answers);

	expect(await readHostWork(stateDirectory)).toMatchObject({ kind: "unknown" });
});

test("restarts a host only when that ends no work", () => {
	expect(findObstacle({ kind: "running", workingSessions: 0 })).toBeUndefined();
	expect(findObstacle({ kind: "running", workingSessions: 1 })).toStartWith("a session works");
	expect(findObstacle({ kind: "running", workingSessions: 2 })).toStartWith("2 sessions work");
	expect(findObstacle({ kind: "unknown", reason: "it closed the connection" })).toContain("it closed the connection");
});
