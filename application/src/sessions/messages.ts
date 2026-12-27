import type { ContentBlock, ImageContent, TranscriptEntry } from "jade-client";

/**
 * What a message of the person holds. The images come first and the `comments` last, each in a block of its own. One of
 * either needs no text.
 */
export function personContent(
	text: string,
	images: readonly ImageContent[] = [],
	comments: readonly string[] = [],
): ContentBlock[] {
	const isWhole = images.length > 0 || comments.length > 0;

	return [
		...images.map((image) => ({ type: "image" as const, ...image })),
		...(isWhole && text === "" ? [] : [{ type: "text" as const, text }]),
		...comments.map((comment) => ({ type: "text" as const, text: comment })),
	];
}

/** A message of the person, as an entry of a transcript. */
export function personMessage(identifier: string, text: string, images: readonly ImageContent[] = []): TranscriptEntry {
	return { type: "message", identifier, role: "user", content: personContent(text, images) };
}

/** An answer of the agent, as an entry of a transcript. */
export function agentMessage(identifier: string, text: string): TranscriptEntry {
	return { type: "message", identifier, role: "assistant", content: [{ type: "text", text }] };
}
