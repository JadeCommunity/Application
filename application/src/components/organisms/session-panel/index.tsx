import type { Session } from "../../../sessions/session";

import { IconButton } from "@jade/components/icon-button";
import { panelLeftIcon } from "@jade/icons";
import { Scroll, Text, View } from "nsh";
import { TextView, TitleBar } from "nsh/base";
import { t } from "nsh/i18n";

import { ProjectMark } from "../../atoms/project-mark";
import { Composer } from "../../molecules/composer";
import { sessionPanelClasses } from "./classes";

type SessionPanelProperties = {
	session: Session;
	sidebarHidden: boolean;

	/** How long the button that shows the sidebar fades as the sidebar moves. */
	sidebarFadeMilliseconds: number;

	onShowSidebar: () => void;
	onSend: (text: string) => void;
};

export function SessionPanel(properties: SessionPanelProperties) {
	const classes = () => sessionPanelClasses({ sidebarHidden: properties.sidebarHidden });

	return (
		<View class={classes().base()}>
			<View class={classes().header()}>
				<TitleBar class={classes().titleBar()}>
					<View class={classes().heading()}>
						<View
							disabled={!properties.sidebarHidden}
							accessibilityElementsHidden={!properties.sidebarHidden}
							class={classes().showSidebar()}
							style={{ transitionDuration: properties.sidebarFadeMilliseconds }}
						>
							<IconButton icon={panelLeftIcon} label={t("sidebar.show")} onPress={properties.onShowSidebar} />
						</View>
						<View class={classes().path()}>
							<ProjectMark project={properties.session.project} />
							<Text class={classes().project()}>{properties.session.project}</Text>
							<Text class={classes().separator()}>/</Text>
							<Text class={classes().title()}>{properties.session.title}</Text>
						</View>
					</View>
				</TitleBar>
			</View>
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
								<TextView markdown={message().text} selectable class={classes().messageText()} />
							</If>
						)}
					</Each>
				</View>
			</Scroll>
			<View class={classes().composer()}>
				<Composer model={properties.session.model} effort={properties.session.effort} onSend={properties.onSend} />
			</View>
		</View>
	);
}
