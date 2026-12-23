import type { AgentName, Message as MessageContent } from "../../../sessions/session";

import { Text, View } from "nsh";
import { TextView } from "nsh/base";
import { t } from "nsh/i18n";

import { openWebPage } from "../../../links/web";
import { AGENT_NAMES } from "../../../sessions/session";
import { messageClasses } from "./classes";

type MessageProperties = {
	message: MessageContent;

	/** The agent that answers in the session. */
	agent: AgentName;
};

/** A message of a transcript: what the person wrote in a bubble at the right, and an answer of the agent across. */
export function Message(properties: MessageProperties) {
	const classes = () => messageClasses();
	const author = () => (properties.message.role === "agent" ? AGENT_NAMES[properties.agent] : t("message.person"));

	return (
		<View role="group" accessibilityLabel={author()} class={classes().base()}>
			<If
				when={properties.message.role === "agent"}
				else={
					<View class={classes().prose()}>
						<View selectable class={classes().person()}>
							<Text class={classes().text()}>{properties.message.text}</Text>
						</View>
					</View>
				}
			>
				<TextView
					markdown={properties.message.text}
					selectable
					onLinkPress={({ url }) => openWebPage(url)}
					class={classes().text()}
					classes={{
						paragraph: classes().prose(),
						list: classes().prose(),
						blockquote: classes().prose(),
						rule: classes().prose(),
						details: classes().prose(),
						footnotes: classes().prose(),
						heading: classes().heading({ class: classes().prose() }),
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
