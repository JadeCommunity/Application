import type { Mention } from "../../../sessions/mentions";

import { Text } from "nsh";

import { splitMentions } from "../../../sessions/mentions";
import { mentionedTextClasses } from "./classes";

type MentionedTextProperties = {
	text: string;

	/** The files that it names. */
	mentions: readonly Mention[];
};

/** What a `Text` holds for a text of the person, with the files that it names as mentions. */
export function MentionedText(properties: MentionedTextProperties) {
	return (
		<Each of={splitMentions(properties.text, properties.mentions)}>
			{(part) => <Text class={part().mention && mentionedTextClasses().mention()}>{part().text}</Text>}
		</Each>
	);
}
