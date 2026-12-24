import type { HostAgent } from "jade-client";

import { Icon } from "@jade/components/icon";
import { circleCheckIcon, triangleAlertIcon } from "@jade/icons";
import { platform, Text, View } from "nsh";
import { TextView } from "nsh/base";
import { t } from "nsh/i18n";

import { agentStatusClasses } from "./classes";

type AgentStatusProperties = {
	agent: HostAgent;

	/** Whether it stands among other agents, so that it says which one it is. */
	named?: boolean;

	/** Whether it stands in a button, where the person can select nothing. */
	inButton?: boolean;
};

/** Whether an agent can start, and otherwise what the person can do about it, in the words of its plugin. */
export function AgentStatus(properties: AgentStatusProperties) {
	const isReady = () => properties.agent.state === "ready";
	const state = () => t(`agent.states.${properties.agent.state}`);
	const classes = () => agentStatusClasses({ ready: isReady(), touch: !platform.desktop });

	return (
		<View class={classes().base()}>
			<View class={classes().state()}>
				<Icon glyph={isReady() ? circleCheckIcon : triangleAlertIcon} size={12} class={classes().stateIcon()} />
				<Text class={classes().stateText()}>
					{properties.named ? t("agent.stateOf", { agent: properties.agent.name, state: state() }) : state()}
				</Text>
			</View>
			<If when={isReady() ? undefined : properties.agent.hint}>
				{(hint) =>
					properties.inButton ? (
						<Text class={classes().hint()}>{hint().replaceAll("`", "")}</Text>
					) : (
						// The commands in it are for a terminal, so the person can copy them.
						<TextView markdown={hint()} selectable class={classes().hint()} classes={{ code: classes().code() }} />
					)
				}
			</If>
		</View>
	);
}
