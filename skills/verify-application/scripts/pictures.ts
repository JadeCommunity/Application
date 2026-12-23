// Compiles pictures.swift once for each version of it, and calls it.
import type { ChildProcess } from "node:child_process";

import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { once } from "node:events";
import * as files from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

import { fail } from "./checkout";

const SOURCE = join(import.meta.dirname, "pictures.swift");

/** How long a recorder may take to write its last frames. */
const LAST_FRAMES_MILLISECONDS = 5000;

/** The program, compiled when this version of it was not yet, which takes some seconds. */
export function build(): string {
	const version = createHash("sha256").update(files.readFileSync(SOURCE)).digest("hex").slice(0, 12);
	const program = join(tmpdir(), `jade-verify-pictures-${version}`);

	if (files.existsSync(program)) return program;

	// Another run may compile it at the same time, so each writes its own file and the last one stays.
	const partial = `${program}-${process.pid}`;
	const compiler = spawnSync("/usr/bin/xcrun", ["swiftc", "-O", "-swift-version", "5", SOURCE, "-o", partial], {
		encoding: "utf8",
	});

	if (compiler.status !== 0) fail(`pictures.swift does not compile:\n${compiler.stderr}`);

	files.renameSync(partial, program);

	return program;
}

export function pictures(...parameters: string[]): string {
	const { status, stdout, stderr } = spawnSync(build(), parameters, { encoding: "utf8" });

	if (status !== 0) fail(stderr);

	return stdout.trim();
}

/** Films the window of a process until its standard input ends. */
export function film(host: string, folder: string, region: string, scale: number): ChildProcess {
	return spawn(build(), ["record", host, folder, region, String(scale)], { stdio: ["pipe", "ignore", "inherit"] });
}

/** Ends a recorder, and waits for its last frames. */
export async function stopFilming(recorder: ChildProcess) {
	recorder.stdin?.end();

	// macOS may never answer a recorder whose window is gone, and this process cannot end before the recorder does.
	if (recorder.exitCode === null)
		await Promise.race([once(recorder, "exit"), sleep(LAST_FRAMES_MILLISECONDS, undefined, { ref: false })]);

	recorder.kill("SIGKILL");
}
