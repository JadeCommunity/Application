import type { Agent } from "jade-client";

import { Icon } from "@jade/components/icon";
import { circleCheckIcon, triangleAlertIcon } from "@jade/icons";
import { platform, Text, View } from "nsh";
import { TextView } from "nsh/base";
import { t } from "nsh/i18n";

import { nameNeed } from "../../../sessions/agents";
import { isReady } from "../../../sessions/starting";
import { agentStatusClasses } from "./classes";

type AgentStatusProperties = {
	agent: Agent;

	/** Whether it stands among other agents, so that it says which one it is. */
	named?: boolean;

	/** Whether it stands in a button, where the person can select nothing. */
	inButton?: boolean;
};

/** Whether an agent can start, and otherwise what the person can do about it, in the words of its plugin. */
export function AgentStatus(properties: AgentStatusProperties) {
	const canStart = () => isReady(properties.agent);
	const state = () => (canStart() ? t("agent.states.ready") : nameNeed(properties.agent));
	const classes = () => agentStatusClasses({ ready: canStart(), touch: !platform.desktop });

	return (
		<View class={classes().base()}>
			<View class={classes().state()}>
				<Icon glyph={canStart() ? circleCheckIcon : triangleAlertIcon} size={12} class={classes().stateIcon()} />
				<Text class={classes().stateText()}>
					{properties.named ? t("agent.stateOf", { agent: properties.agent.name, state: state() }) : state()}
				</Text>
			</View>
			<If when={canStart() ? undefined : properties.agent.hint}>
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
