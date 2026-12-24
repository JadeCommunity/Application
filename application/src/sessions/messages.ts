import type { HostEntry } from "jade-client";

/** A message of the person, as an entry of a transcript. */
export function personMessage(identifier: string, text: string): HostEntry {
	return { kind: "message", identifier, role: "person", blocks: [{ kind: "text", text }] };
}

/** An answer of the agent, as an entry of a transcript. */
export function agentMessage(identifier: string, text: string): HostEntry {
	return { kind: "message", identifier, role: "agent", blocks: [{ kind: "text", text }] };
}
