import { spawnSync } from "node:child_process";
import { join } from "node:path";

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
export function updateHost(installed: string, stateDirectory: string): HostUpdate {
	if (runJade(installed, stateDirectory, "status").exitCode === NO_HOST) return { kind: "noHost" };

	const restart = runJade(installed, stateDirectory, "restart");

	if (restart.exitCode === 0) return { kind: "restarted" };

	if (restart.exitCode !== HOST_GOES_ON) throw new Error(`The host did not restart: ${restart.message}`);

	return { kind: "goesOn", reason: restart.message };
}

/** Runs the `jade` of the installed application, always on the state directory that it is given. */
function runJade(installed: string, stateDirectory: string, command: "status" | "restart") {
	const { status, stderr, error } = spawnSync(
		join(installed, "Contents", "Helpers", "jade"),
		[command, "--state-directory", stateDirectory],
		{ encoding: "utf8" },
	);

	if (error) throw error;

	return { exitCode: status, message: stderr.trim() };
}
