import type { Message, Settings } from "./protocol";
// Runs steps as a test of `nsh test` and reads what the harness tells.
import type { ChildProcess } from "node:child_process";

import { spawn } from "node:child_process";
import * as files from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { setTimeout as sleep } from "node:timers/promises";

import { fail, Failure, output, root, say, scratch } from "./checkout";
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

export type Run = { succeeded: boolean; messages: Message[] };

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

/** Copies the application into `folder` with its motions `slower` times slower, so that the checkout stays as it is. */
export function copySlowed(folder: string, slower: number) {
	for (const name of ["application", "packages", "locales", "nsh.json", "package.json"])
		files.cpSync(join(root, name), join(folder, name), {
			recursive: true,
			verbatimSymlinks: true,
			mode: files.constants.COPYFILE_FICLONE,
		});

	files.symlinkSync(join(root, "node_modules"), join(folder, "node_modules"));

	// The Rust of the checkout stays where it is, so that Cargo does not build it again for the copy.
	const configuration = join(folder, "nsh.json");
	files.writeFileSync(
		configuration,
		files
			.readFileSync(configuration, "utf8")
			.replaceAll('"path": "application/ext/', `"path": "${root}/application/ext/`),
	);

	const changed: string[] = [];
	const slow = (name: string, value: string) => {
		const slowed = String(Number(value) * slower);
		changed.push(`${name} ${value} -> ${slowed}`);

		return slowed;
	};

	const sources = ["application/src", "packages/components/src"].flatMap((path) =>
		files.globSync(join(folder, path, "**/*.{ts,tsx}")),
	);

	for (const file of sources) {
		const source = files.readFileSync(file, "utf8");
		const result = source
			.replaceAll(
				/\b([A-Z_]*SECONDS)( = )([\d.]+)/g,
				(_, name: string, sign: string, value: string) => name + sign + slow(name, value),
			)
			.replaceAll(
				/(?<=[\s"':])(duration|delay)-(\d+)\b/g,
				(_, name: string, value: string) => `${name}-[${slow(name, value)}ms]`,
			);

		if (result !== source) files.writeFileSync(file, result);
	}

	if (changed.length === 0) fail("No motion was found to slow down: see copySlowed in run.ts.");

	say(`slowed: ${changed.join(", ")}`);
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
	/** The checkout, or a slowed copy of it. */
	source: string;

	/** Holds the test. It is inside `source`, because NSH looks for nsh.json around a test. */
	folder: string;

	platform: Platform;
	onHost?: (host: string) => void;
};

export async function run(steps: string, settings: Settings, options: RunOptions): Promise<Run> {
	const test = join(options.folder, "steps.test.tsx");
	const harness = join(import.meta.dirname, "harness");
	const complete: Settings = { ...settings, entry: join(options.source, settings.entry) };

	// The steps start on the first line, so the line of an error is theirs. Imports work from the last one.
	files.writeFileSync(
		test,
		`verify(async ({ application, expect, t, label, shot, record, slower }) => { ${steps}
}, ${JSON.stringify(complete)});
import { verify } from ${JSON.stringify(harness)};
`,
	);

	const platform = options.platform;
	const target = Number.isInteger(platform) ? [`--attach=${platform}`] : ARGUMENTS[platform as keyof typeof ARGUMENTS];
	const runner = spawn("nsh", ["test", test, ...target], {
		cwd: options.source,
		stdio: ["ignore", "pipe", "pipe"],
		env: { ...process.env, CARGO_TARGET_DIR: join(root, "target") },
		timeout: settings.timeout * settings.variants.length + BUILD_TIMEOUT,
	});

	if (options.onHost) void findHost(runner).then((host) => host && options.onHost?.(host));

	const messages: Message[] = [];
	const listen = (line: string) => {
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

	return { succeeded: status === 0, messages };
}
