// A session of `nsh run` without a window, for many short looks at one application, and what else runs on this machine.
import { spawn } from "node:child_process";
import * as files from "node:fs";
import { createServer } from "node:net";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

import { fail, output, root, say, scratch } from "./checkout";

type Session = { process: number; port: number; language: string };

const FILE = join(scratch, "session.json");
const LOG = join(scratch, "session.log");

/** The first port of these sessions, away from 8790, where `nsh run` starts to look for one. */
const FIRST_PORT = 8900;

function isFree(port: number): Promise<boolean> {
	return new Promise((settle) => {
		const server = createServer();
		server.once("error", () => settle(false));
		server.listen(port, "127.0.0.1", () => server.close(() => settle(true)));
	});
}

async function findPort(port = FIRST_PORT): Promise<number> {
	return (await isFree(port)) ? port : findPort(port + 1);
}

/** The session that this checkout started, while it runs. Its process must still be that `nsh run`, not one that got its number. */
export function currentSession(): Session | null {
	if (!files.existsSync(FILE)) return null;

	const session = JSON.parse(files.readFileSync(FILE, "utf8")) as Session;
	const command = output("ps", "-o", "command=", "-p", String(session.process));

	return command.includes(`--port ${session.port}`) ? session : null;
}

export async function start(language: string) {
	const running = currentSession();

	if (running) fail(`A session of this checkout runs on port ${running.port}. Stop it first.`);

	files.mkdirSync(scratch, { recursive: true });

	const port = await findPort();
	const log = files.openSync(LOG, "w");
	const child = spawn(
		"nsh",
		[
			"run",
			"--target",
			"macos",
			"--headless",
			"--auto-reload",
			"--port",
			String(port),
			"--",
			"-AppleLanguages",
			`(${language})`,
		],
		{ cwd: root, detached: true, stdio: ["ignore", log, log] },
	);
	child.on("error", () => console.error("nsh is not on PATH: see Launch in SKILL.md."));
	child.unref();

	const session = { process: child.pid ?? 0, port, language };
	files.writeFileSync(FILE, JSON.stringify(session));

	for (let attempt = 0; attempt < 300 && child.exitCode === null; attempt += 1) {
		if (files.readFileSync(LOG, "utf8").includes("connected")) {
			say(`ready on port ${port}, process ${session.process}, log ${LOG}`);

			return;
		}

		await sleep(100);
	}

	await stop();
	fail(`The session did not start:\n${files.readFileSync(LOG, "utf8")}`);
}

/** Ends the session of this checkout, and what the runs that were killed left behind. */
export async function stop() {
	const session = currentSession();

	if (session) {
		process.kill(session.process);

		while (currentSession()) await sleep(50);
	}

	files.rmSync(FILE, { force: true });

	for (const name of files.existsSync(scratch) ? files.readdirSync(scratch) : []) {
		const isLeftover = /^\d+$/.test(name) && output("ps", "-o", "pid=", "-p", name) === "";

		if (!isLeftover) continue;

		// The test of that run has this folder in its command, which no other process has.
		const folder = join(scratch, name);

		for (const runner of output("pgrep", "-f", `${folder}/`).split("\n").filter(Boolean)) process.kill(Number(runner));

		files.rmSync(folder, { recursive: true });
	}

	say(session ? `stopped the session on port ${session.port}` : "no session of this checkout runs");
}

/** Every session of `nsh run` and `nsh dev` on this machine, with whose it is. */
export function listSessions(): string[] {
	const own = currentSession()?.process;

	const listeners = output("lsof", "-nP", "-a", "-c", "/^nsh$/", "-iTCP", "-sTCP:LISTEN", "-Fpn");

	// Each process is a line p<number>, a line f<descriptor> and a line n<address>:<port>.
	return [...listeners.matchAll(/^p(\d+)\nf\d+\nn.*:(\d+)$/gm)].map(([, process, port]) => {
		const folder = /^n(.*)$/m.exec(output("lsof", "-a", "-p", process, "-d", "cwd", "-Fn"))?.[1];
		const owner = Number(process) === own ? "yours" : "not yours, leave it alone";

		return `port ${port}, process ${process}, ${folder}: ${owner}`;
	});
}
