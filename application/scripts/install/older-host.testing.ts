import type { Server } from "node:net";

import { createServer } from "node:net";
import { join } from "node:path";

export const GREETING = JSON.stringify({ jsonrpc: "2.0", id: 1, result: { version: 2, capabilities: {}, run: "a" } });

/** The answer to `session/list` with a session in each of these states. */
export function list(...states: string[]): string {
	return JSON.stringify({
		jsonrpc: "2.0",
		id: 2,
		result: { sessions: states.map((state) => ({ state, title: "Ação" })), sequence: 7 },
	});
}

function frame(text: string): Buffer {
	const header = Buffer.alloc(5);
	header.writeUInt32BE(Buffer.byteLength(text));

	return Buffer.concat([header, Buffer.from(text)]);
}

/** A host that gives these answers in turn, each in pieces, as a socket may. Without one left, it closes the connection. */
export async function serve(stateDirectory: string, ...answers: string[]): Promise<Server> {
	const server = createServer((socket) => {
		socket.on("data", () => {
			const answer = answers.shift();

			if (answer === undefined) return socket.end();

			const bytes = frame(answer);
			socket.write(bytes.subarray(0, 3));
			setTimeout(() => socket.write(bytes.subarray(3)), 5);
		});
	});

	await new Promise<void>((listening) => server.listen(join(stateDirectory, "host.sock"), listening));

	return server;
}
