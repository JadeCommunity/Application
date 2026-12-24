// The end of `devenv tasks run application:install`: it puts a new build in the place of the installed application, gives
// that a host of its version, and says what is left to do.
//
//   bun application/scripts/install/index.ts <installed application> <state directory> [<new build>]
import { spawnSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { basename } from "node:path";

import { findObstacle, readHostWork, restartHost } from "./host";
import { replaceApplication } from "./replace";

const [installed, stateDirectory, built] = process.argv.slice(2);

if (!installed || !stateDirectory) throw new Error("Name the installed application and its state directory.");

const name = basename(installed, ".app");

if (built) {
	replaceApplication(built, installed);
	say(`${name} is new in ${installed}.`);
}

if (built && spawnSync("/usr/bin/pgrep", ["-f", `^${realpathSync(installed)}/Contents/MacOS/`]).status === 0)
	say(`${name} is open, and stays as it was until you close it and open it again.`);

const work = await readHostWork(stateDirectory);

if (work.kind === "noHost") say(`No host runs. ${name} starts one when it opens.`);

if (work.kind !== "noHost") replaceHost(installed, stateDirectory, findObstacle(work));

function replaceHost(application: string, directory: string, obstacle: string | undefined) {
	if (obstacle !== undefined)
		return say(
			`The host goes on in the old version, because ${obstacle}. Run this command again when no session works: it only restarts the host then.`,
		);

	restartHost(application, directory);
	say("No session works, so the host was restarted in the new version.");
}

function say(line: string) {
	process.stdout.write(`${line}\n`);
}
