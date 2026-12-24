import { spawnSync } from "node:child_process";
import { join } from "node:path";

import { findObstacle, readHostWork } from "./older-host";

/** What became of the host of a state directory. */
export type HostUpdate =
	| { kind: "noHost" }
	| { kind: "restarted" }

	/** The host goes on in the old version, because a restart could end work. */
	| { kind: "goesOn"; reason: string };

/** The exit codes of `jade` that tell what a script can go on from (D-0149). */
const NO_HOST = 3;
const HOST_GOES_ON = 4;

/**
 * Replaces the host of a state directory with the one of the installed application, unless that ends work. The host
 * itself decides, and takes no new work from then on.
 */
export async function updateHost(installed: string, stateDirectory: string): Promise<HostUpdate> {
	const status = runJade(installed, stateDirectory, "status", "--json");

	if (status.exitCode === NO_HOST) return { kind: "noHost" };

	const restart = runJade(installed, stateDirectory, "restart");

	if (restart.exitCode === 0) return { kind: "restarted" };

	if (restart.exitCode !== HOST_GOES_ON) throw new Error(`The host did not restart: ${restart.message}`);

	if (status.exitCode === 0 && isOlder(status.output)) return updateOlderHost(installed, stateDirectory);

	return { kind: "goesOn", reason: restart.message };
}

/**
 * Whether a host is from before `host/stop` (T-0158). It cannot decide about its end, and the same change made the status
 * say what the sessions do.
 */
function isOlder(status: string): boolean {
	return (JSON.parse(status) as { sessions?: unknown }).sessions === undefined;
}

/**
 * Asks an older host for its sessions, and ends it only when none works. A turn that starts between the two would end,
 * which only the host itself can prevent.
 *
 * This, `isOlder` and the files `older-host*.ts` can go once ~/Applications/Jade.app has a host with `host/stop`, which
 * its first update to a commit with this file gives it.
 */
async function updateOlderHost(installed: string, stateDirectory: string): Promise<HostUpdate> {
	const work = await readHostWork(stateDirectory);

	if (work.kind === "noHost") return { kind: "noHost" };

	const obstacle = findObstacle(work);

	if (obstacle !== undefined) return { kind: "goesOn", reason: obstacle };

	const { exitCode, message } = runJade(installed, stateDirectory, "restart", "--force");

	if (exitCode !== 0) throw new Error(`The host did not restart: ${message}`);

	return { kind: "restarted" };
}

/** Runs the `jade` of the installed application, always on the state directory that it is given. */
function runJade(installed: string, stateDirectory: string, command: "status" | "restart", ...options: string[]) {
	const { status, stdout, stderr, error } = spawnSync(
		join(installed, "Contents", "Helpers", "jade"),
		[command, "--state-directory", stateDirectory, ...options],
		{ encoding: "utf8" },
	);

	if (error) throw error;

	return { exitCode: status, output: stdout, message: stderr.trim() };
}
