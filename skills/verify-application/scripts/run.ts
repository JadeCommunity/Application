import type { Message, Settings } from "./protocol";
// Runs steps as a test of `nsh test` and reads what the harness tells.
import type { ChildProcess } from "node:child_process";

import { spawn } from "node:child_process";
import * as files from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { setTimeout as sleep } from "node:timers/promises";

import { Failure, output, root, say, scratch } from "./checkout";
import { MESSAGE_PREFIX } from "./protocol";

/** What runs the application: NSH alone, the AppKit host without or with a window on the screen, or a session on a port. */
export type Platform = "engine" | "host" | "window" | number;

const ARGUMENTS = {
	engine: [],
	host: ["--target", "macos", "--headless"],
	window: ["--target", "macos"],
};

/** How long NSH may build the host of the application with its Rust, which a checkout does once. */
const BUILD_TIMEOUT = 20 * 60_000;

export type Run = {
	succeeded: boolean;
	messages: Message[];

	/** Whether NSH drew the pictures itself, because the window server gave none. They are not what the screen shows. */
	drawnInProcess: boolean;
};

/** What NSH warns with when it draws a picture itself. */
const DRAWN_IN_PROCESS = "screenshot drawn in process";

/** Runs with a folder of this run alone, and removes it. */
export async function withScratch<Result>(action: (folder: string) => Promise<Result>): Promise<Result> {
	const folder = join(scratch, String(process.pid));
	files.mkdirSync(folder, { recursive: true });

	try {
		return await action(folder);
	} finally {
		files.rmSync(folder, { recursive: true });
	}
}

/**
 * The AppKit host that a run of `nsh test` started. It is a child of that run, so it is never one of another session. NSH
 * names it after the crate of the application, and Cargo has that name in its arguments while it builds.
 */
async function findHost(runner: ChildProcess): Promise<string | undefined> {
	while (runner.exitCode === null) {
		const [host] = output("pgrep", "-f", "-P", String(runner.pid), "^[^ ]*macos-host").split("\n");

		if (host) return host;

		await sleep(20);
	}

	return undefined;
}

type RunOptions = {
	/** Holds the test. It is inside the checkout, because NSH looks for nsh.json around a test. */
	folder: string;

	platform: Platform;
	onHost?: (host: string) => void;
};

export async function run(steps: string, settings: Settings, options: RunOptions): Promise<Run> {
	const test = join(options.folder, "steps.test.tsx");
	const harness = join(import.meta.dirname, "harness");
	const complete: Settings = { ...settings, entry: join(root, settings.entry) };

	// The steps start on the first line, so the line of an error is theirs. Imports work from the last one.
	files.writeFileSync(
		test,
		`verify(async ({ application, expect, t, label, shot, record }) => { ${steps}
}, ${JSON.stringify(complete)});
import { verify } from ${JSON.stringify(harness)};
`,
	);

	const platform = options.platform;
	const target = Number.isInteger(platform) ? [`--attach=${platform}`] : ARGUMENTS[platform as keyof typeof ARGUMENTS];
	const runner = spawn("nsh", ["test", test, ...target], {
		cwd: root,
		stdio: ["ignore", "pipe", "pipe"],
		timeout: settings.timeout * settings.variants.length + BUILD_TIMEOUT,
	});

	if (options.onHost) void findHost(runner).then((host) => host && options.onHost?.(host));

	const messages: Message[] = [];
	let drawnInProcess = false;
	const listen = (line: string) => {
		if (line.includes(DRAWN_IN_PROCESS)) drawnInProcess = true;

		if (!line.startsWith(MESSAGE_PREFIX)) return say(line);

		messages.push(JSON.parse(line.slice(MESSAGE_PREFIX.length)) as Message);
	};

	// nsh writes what a test logs to the second one.
	createInterface({ input: runner.stdout }).on("line", listen);
	createInterface({ input: runner.stderr }).on("line", listen);

	const status = await new Promise<number | null>((settle, reject) => {
		runner.on("close", settle);
		runner.on("error", () => reject(new Failure("nsh is not on PATH: see Launch in SKILL.md.")));
	});

	return { succeeded: status === 0, messages, drawnInProcess };
}
