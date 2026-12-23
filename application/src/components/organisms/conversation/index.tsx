import type { Session } from "../../../sessions/session";

import { Scroll, Text, View } from "nsh";
import { TextView } from "nsh/base";

import { Composer } from "../../molecules/composer";
import { conversationClasses } from "./classes";

type ConversationProperties = {
	session: Session;

	/** What the person wrote in the composer and did not send. */
	draft: string;
	onDraftChange: (text: string) => void;

	/** The composer takes the focus as the conversation shows. */
	autoFocus?: boolean;

	onSend: (text: string) => void;
};

/** The screen of an open session. The layout that shows it draws the title above it and the surface under it. */
export function Conversation(properties: ConversationProperties) {
	const classes = () => conversationClasses();

	return (
		<View class={classes().base()}>
			<Scroll class={classes().transcript()} contentClass={classes().transcriptContent()}>
				<View class={classes().messages()}>
					<Each
						of={properties.session.transcript}
						key={(message) => `${properties.session.identifier}/${message.identifier}`}
					>
						{(message) => (
							<If
								when={message().role === "agent"}
								else={
									<View class={classes().personMessage()}>
										<Text class={classes().messageText()}>{message().text}</Text>
									</View>
								}
							>
								<TextView
									markdown={message().text}
									selectable
									class={classes().messageText()}
									classes={{
										codeBlock: classes().messageBox(),
										alert: classes().messageBox(),
										mathBlock: classes().messageBox(),
									}}
								/>
							</If>
						)}
					</Each>
				</View>
			</Scroll>
			<View class={classes().composer()}>
				<Composer
					model={properties.session.model}
					effort={properties.session.effort}
					draft={properties.draft}
					autoFocus={properties.autoFocus}
					onDraftChange={properties.onDraftChange}
					onSend={properties.onSend}
				/>
			</View>
		</View>
	);
}
