// The end of `devenv tasks run application:install`: it puts a new build in the place of the installed application, gives
// that a host of its version, and says what is left to do.
//
//   bun application/scripts/install/index.ts <installed application> <state directory> [<new build>]
import { spawnSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { basename } from "node:path";

import { updateHost } from "./host";
import { replaceApplication } from "./replace";

const [installed, stateDirectory, built] = process.argv.slice(2);

if (!installed || !stateDirectory) throw new Error("Name the installed application and its state directory.");

const name = basename(installed, ".app");

if (built) {
	replaceApplication(built, installed);
	say(`${name} is new in ${installed}.`);
}

if (built && spawnSync("/usr/bin/pgrep", ["-f", `^${realpathSync(installed)}/Contents/MacOS/`]).status === 0)
	say(
		`${name} is open, and stays as it was until you quit it and open it again. Closing its window does not quit it: choose "Quit ${name}" in its menu at the top of the screen, or press Command+Q.`,
	);

const update = updateHost(installed, stateDirectory);

switch (update.kind) {
	case "noHost":
		say(`No host runs. ${name} starts one when it opens.`);
		break;
	case "restarted":
		say("No session works, so the host was restarted in the new version.");
		break;
	case "goesOn":
		say("The host goes on in the old version:");
		say(update.reason);
		say("Run this command again when no session works: it only restarts the host then.");
}

function say(line: string) {
	process.stdout.write(`${line}\n`);
}
