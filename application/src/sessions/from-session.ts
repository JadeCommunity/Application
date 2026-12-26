import type { MessageSender } from "jade-client";

/** What another session wrote in the place of the person: a brief, a message or a report. */
export type FromSession = {
	sender: MessageSender;

	/** What the host told the agent about it, in English, such as how the turn of a report ended. */
	note: string;

	/** The words of the other session. */
	text: string;
};

/** The space between the line of the host at the start of the text and the text itself. */
const AFTER_NOTE = "\n\n";

/**
 * The words of a session as it wrote them. The host marks each line of them as a quotation, so that an agent never takes one
 * for a line of the host. A text with another line has no such marks, such as that of an older host.
 */
function unquote(text: string): string {
	const lines = text.split("\n");

	return lines.every((line) => line.startsWith(">"))
		? lines.map((line) => line.slice(line.startsWith("> ") ? 2 : 1)).join("\n")
		: text;
}

/** Takes the text that an agent got from another session apart. The host puts a line of its own at its start. */
export function readFromSession(sender: MessageSender, whole: string): FromSession {
	const end = whole.indexOf(AFTER_NOTE);

	if (end === -1) return { sender, note: "", text: whole };

	return { sender, note: whole.slice(0, end), text: unquote(whole.slice(end + AFTER_NOTE.length)) };
}
