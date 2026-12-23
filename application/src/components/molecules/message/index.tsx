import type { Message as MessageContent } from "../../../sessions/session";

import { Text, View } from "nsh";
import { TextView } from "nsh/base";

import { openWebPage } from "../../../links/web";
import { messageClasses } from "./classes";

type MessageProperties = {
	message: MessageContent;
};

/** A message of a transcript: what the person wrote in a bubble at the right, and an answer of the agent across. */
export function Message(properties: MessageProperties) {
	const classes = () => messageClasses();

	return (
		<View class={classes().base()}>
			<If
				when={properties.message.role === "agent"}
				else={
					<View class={classes().person()}>
						<Text class={classes().text()}>{properties.message.text}</Text>
					</View>
				}
			>
				<TextView
					markdown={properties.message.text}
					selectable
					onLinkPress={({ url }) => openWebPage(url)}
					class={classes().text()}
					classes={{
						codeBlock: classes().box(),
						alert: classes().box(),
						mathBlock: classes().box(),
					}}
				/>
			</If>
		</View>
	);
}
