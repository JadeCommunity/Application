import type { Session } from "../../../sessions/session";

import { IconButton } from "@jade/components/icon-button";
import { panelLeftIcon } from "@jade/icons";
import { Scroll, Text, View } from "nsh";
import { TextView, TitleBar } from "nsh/base";

import { ProjectMark } from "../../atoms/project-mark";
import { Composer } from "../../molecules/composer";
import { classes } from "./classes";

type SessionPanelProperties = {
	session: Session;
	sidebarHidden: boolean;

	/** How long the button that shows the sidebar fades as the sidebar moves. */
	sidebarFadeMilliseconds: number;

	onShowSidebar: () => void;
	onSend: (text: string) => void;
};

const styles = classes();

export function SessionPanel(properties: SessionPanelProperties) {
	return (
		<View class={styles.panel()}>
			<View class={styles.header()}>
				<TitleBar class={styles.titleBar()}>
					<View class={styles.heading()}>
						<View
							disabled={!properties.sidebarHidden}
							accessibilityElementsHidden={!properties.sidebarHidden}
							class={styles.showSidebar({ sidebarHidden: properties.sidebarHidden })}
							style={{ transitionDuration: properties.sidebarFadeMilliseconds }}
						>
							<IconButton icon={panelLeftIcon} label="Show the sidebar" onPress={properties.onShowSidebar} />
						</View>
						<View class={styles.path()}>
							<ProjectMark project={properties.session.project} />
							<Text class={styles.project()}>{properties.session.project}</Text>
							<Text class={styles.separator()}>/</Text>
							<Text class={styles.title()}>{properties.session.title}</Text>
						</View>
					</View>
				</TitleBar>
			</View>
			<Scroll class={styles.transcript()} contentClass={styles.transcriptContent()}>
				<View class={styles.messages()}>
					<Each
						of={properties.session.transcript}
						key={(message) => `${properties.session.identifier}/${message.identifier}`}
					>
						{(message) => (
							<If
								when={message().role === "agent"}
								else={
									<View class={styles.personMessage()}>
										<Text class={styles.messageText()}>{message().text}</Text>
									</View>
								}
							>
								<TextView markdown={message().text} selectable class={styles.messageText()} />
							</If>
						)}
					</Each>
				</View>
			</Scroll>
			<View class={styles.composer()}>
				<Composer onSend={properties.onSend} />
			</View>
		</View>
	);
}
