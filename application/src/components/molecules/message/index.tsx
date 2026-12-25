import type { AgentName } from "../../../sessions/session";
import type { JSX } from "nsh";

import { Text, View } from "nsh";
import { TextView } from "nsh/base";
import { t } from "nsh/i18n";

import { openWebPage } from "../../../links/web";
import { nameAgent } from "../../../sessions/agents";
import { messageClasses } from "./classes";

type MessageProperties = {
	/** A message that has only images has an empty one. */
	text: string;

	/** The images of the message, which stand over its text. */
	images?: JSX.Element;

	/** Whether the person wrote it, and not the agent. */
	isOfPerson: boolean;

	/** The agent that answers in the session. */
	agent: AgentName;

	/** Whether the agent is still writing it. The marks that it has not closed yet then show as if it had. */
	isGrowing: boolean;
};

/** A message of a transcript: what the person wrote in a bubble at the right, and an answer of the agent across. */
export function Message(properties: MessageProperties) {
	const classes = () => messageClasses();
	const author = () => (properties.isOfPerson ? t("message.person") : nameAgent(properties.agent));

	return (
		<View role="group" accessibilityLabel={author()} class={classes().base()}>
			<If
				when={!properties.isOfPerson}
				else={
					<View class={classes().personPlace()}>
						{properties.images}
						<If when={properties.text !== ""}>
							<View selectable class={classes().person()}>
								<Text class={classes().text()}>{properties.text}</Text>
							</View>
						</If>
					</View>
				}
			>
				{properties.images}
				<TextView
					markdown={properties.text}
					// Agents end a line where they mean it, as in a verse or an address.
					options={{ streaming: properties.isGrowing, preserveLineBreaks: true }}
					selectable
					onLinkPress={({ url }) => openWebPage(url)}
					class={classes().text()}
					classes={{
						heading: classes().heading(),
						heading1: classes().heading1(),
						heading2: classes().heading2(),
						heading3: classes().headingBelow(),
						heading4: classes().headingBelow(),
						heading5: classes().headingBelow(),
						heading6: classes().headingBelow(),
						codeBlock: classes().codeBlock(),
						taskMarker: classes().box(),
						alert: classes().box(),
						mathBlock: classes().box(),
					}}
				/>
			</If>
		</View>
	);
}
