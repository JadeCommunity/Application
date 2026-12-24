import type { Socket } from "node:net";

import { execFileSync, spawnSync } from "node:child_process";
import { connect } from "node:net";
import { homedir, userInfo } from "node:os";
import { join } from "node:path";

/** What the host of a state directory does. */
export type HostWork =
	| { kind: "noHost" }
	| { kind: "running"; workingSessions: number }

	/** A host runs, and it did not say what its sessions do. */
	| { kind: "unknown"; reason: string };

/**
 * The versions of the protocol that this speaks. After an update an old host can run, which the new `jade-client` refuses.
 * The two requests are the same in every version so far, and an answer of another form counts as unknown.
 */
const VERSIONS = { minimum: 1, maximum: 2 ** 32 - 1 };

const INITIALIZE = { jsonrpc: "2.0", id: 1, method: "initialize", params: { versions: VERSIONS, capabilities: {} } };
const LIST_SESSIONS = { jsonrpc: "2.0", id: 2, method: "session/list", params: {} };

type Session = { state: string };

type Response = { id?: number; result?: { sessions?: Session[] }; error?: { message: string } };

/** The states in which no turn runs (D-0069). */
const QUIET_STATES = new Set(["active", "settled"]);

/** The size of the header of a frame: the length of what follows in four bytes, and its kind in one (D-0053). */
const HEADER_LENGTH = 5;

/** A host that starts takes a connection before it answers, and loading its plugins takes some seconds. */
const PATIENCE_MILLISECONDS = 30_000;

/**
 * Asks the host of a state directory for its sessions, as a client does, because `jade status` does not say whether one
 * works.
 */
export async function readHostWork(stateDirectory: string): Promise<HostWork> {
	const socket = connect(join(stateDirectory, "host.sock"));
	socket.setTimeout(PATIENCE_MILLISECONDS, () => socket.destroy(new Error("it did not answer")));

	try {
		send(socket, INITIALIZE);

		for await (const { id: identifier, result, error } of readResponses(socket)) {
			if (error) return { kind: "unknown", reason: error.message };

			if (identifier === INITIALIZE.id) send(socket, LIST_SESSIONS);

			if (identifier === LIST_SESSIONS.id) return describe(result?.sessions);
		}

		return { kind: "unknown", reason: "it closed the connection" };
	} catch (error) {
		const { code, message } = error as NodeJS.ErrnoException;

		return code === "ENOENT" || code === "ECONNREFUSED" ? { kind: "noHost" } : { kind: "unknown", reason: message };
	} finally {
		socket.destroy();
	}
}

function describe(sessions: Session[] | undefined): HostWork {
	if (!sessions) return { kind: "unknown", reason: "it did not list its sessions" };

	return { kind: "running", workingSessions: sessions.filter(({ state }) => !QUIET_STATES.has(state)).length };
}

function send(socket: Socket, request: typeof INITIALIZE | typeof LIST_SESSIONS) {
	const payload = Buffer.from(JSON.stringify(request));
	const header = Buffer.alloc(HEADER_LENGTH);
	header.writeUInt32BE(payload.length);

	socket.write(Buffer.concat([header, payload]));
}

async function* readResponses(socket: Socket): AsyncGenerator<Response> {
	let received = Buffer.alloc(0);

	for await (const piece of socket) {
		received = Buffer.concat([received, piece as Buffer]);

		while (received.length >= HEADER_LENGTH) {
			const end = HEADER_LENGTH + received.readUInt32BE(0);

			if (received.length < end) break;

			yield JSON.parse(received.toString("utf8", HEADER_LENGTH, end)) as Response;
			received = received.subarray(end);
		}
	}
}

/** Why a host has to go on, or nothing when a restart ends no work. */
export function findObstacle(work: Exclude<HostWork, { kind: "noHost" }>): string | undefined {
	if (work.kind === "unknown") return `it did not say whether a session works (${work.reason})`;

	if (work.workingSessions === 0) return undefined;

	return work.workingSessions === 1
		? "a session works, and a restart would end its agent"
		: `${work.workingSessions} sessions work, and a restart would end their agents`;
}

/** Replaces the host with the one of the installed application, in the environment that the Finder gives to that. */
export function restartHost(installed: string, stateDirectory: string) {
	const { username, shell } = userInfo();

	const { status, stderr } = spawnSync(
		join(installed, "Contents", "Helpers", "jade"),
		["restart", "--state-directory", stateDirectory],
		{
			encoding: "utf8",

			// The shell of devenv has the tools and the settings of this checkout, which are not for the agents.
			env: {
				HOME: homedir(),
				USER: username,
				LOGNAME: username,
				SHELL: shell ?? undefined,
				TMPDIR: execFileSync("/usr/bin/getconf", ["DARWIN_USER_TEMP_DIR"], { encoding: "utf8" }).trim(),
				PATH: "/usr/bin:/bin:/usr/sbin:/sbin",
				SSH_AUTH_SOCK: process.env["SSH_AUTH_SOCK"],
			},
		},
	);

	if (status !== 0) throw new Error(`The host did not restart: ${stderr}`);
}
