import type { HostEntry, HostMessageImage } from "jade-client";

/** A message of the person, as an entry of a transcript. The images come first, and one alone needs no text. */
export function personMessage(identifier: string, text: string, images: readonly HostMessageImage[] = []): HostEntry {
	return {
		kind: "message",
		identifier,
		role: "person",
		blocks: [
			...images.map((image) => ({ kind: "image" as const, text: "", image })),
			...(images.length > 0 && text === "" ? [] : [{ kind: "text" as const, text }]),
		],
	};
}

/** An answer of the agent, as an entry of a transcript. */
export function agentMessage(identifier: string, text: string): HostEntry {
	return { kind: "message", identifier, role: "agent", blocks: [{ kind: "text", text }] };
}
