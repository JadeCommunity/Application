import type { ImageContent, TranscriptEntry } from "jade-client";

/** A message of the person, as an entry of a transcript. The images come first, and one alone needs no text. */
export function personMessage(identifier: string, text: string, images: readonly ImageContent[] = []): TranscriptEntry {
	return {
		type: "message",
		identifier,
		role: "user",
		content: [
			...images.map((image) => ({ type: "image" as const, ...image })),
			...(images.length > 0 && text === "" ? [] : [{ type: "text" as const, text }]),
		],
	};
}

/** An answer of the agent, as an entry of a transcript. */
export function agentMessage(identifier: string, text: string): TranscriptEntry {
	return { type: "message", identifier, role: "assistant", content: [{ type: "text", text }] };
}
