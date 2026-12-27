import type { Mention } from "../../../sessions/mentions";
import type { AgentName } from "../../../sessions/session";
import type { JSX, ViewRef, ViewStyle } from "nsh";

import { Text, View } from "nsh";
import { t } from "nsh/i18n";

import { nameAgent } from "../../../sessions/agents";
import { MentionedText } from "../../atoms/mentioned-text";
import { FormattedText } from "../formatted-text";
import { messageClasses } from "./classes";

type MessageProperties = {
	/** A message that has only images or comments has an empty one. */
	text: string;

	/** The files that the text of the person names. */
	mentions: readonly Mention[];

	/** The images of the message, which stand over its text. */
	images?: JSX.Element;

	/** The comments on lines that went with it, which stand under its text. */
	comments?: JSX.Element;

	/** Whether the person wrote it, and not the agent. */
	isOfPerson: boolean;

	/** The agent that answers in the session. */
	agent: AgentName;

	/** Whether the agent is still writing it. The marks that it has not closed yet then show as if it had. */
	isGrowing: boolean;

	/** What of its look is computed as it runs, such as a motion. */
	style?: ViewStyle;

	/** The keyboard came to a block of code or to a table in it. */
	onReach: (block: ViewRef) => void;
};

/** A message of a transcript: what the person wrote in a bubble at the right, and an answer of the agent across. */
export function Message(properties: MessageProperties) {
	const classes = () => messageClasses();
	const author = () => (properties.isOfPerson ? t("message.person") : nameAgent(properties.agent));

	return (
		<View role="group" accessibilityLabel={author()} class={classes().base()} style={properties.style}>
			<If
				when={!properties.isOfPerson}
				else={
					<View class={classes().personPlace()}>
						{properties.images}
						<If when={properties.text !== ""}>
							<View selectable class={classes().person()}>
								<Text class={classes().text()}>
									<MentionedText text={properties.text} mentions={properties.mentions} />
								</Text>
							</View>
						</If>
						{properties.comments}
					</View>
				}
			>
				{properties.images}
				<FormattedText
					text={properties.text}
					isGrowing={properties.isGrowing}
					class={classes().text()}
					onReach={properties.onReach}
				/>
			</If>
		</View>
	);
}
