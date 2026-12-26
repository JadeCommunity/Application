import type { Agent } from "jade-client";

import { Icon } from "@jade/components/icon";
import { circleCheckIcon, triangleAlertIcon } from "@jade/icons";
import { platform, Text, View } from "nsh";
import { TextView } from "nsh/base";
import { t } from "nsh/i18n";

import { nameNeed } from "../../../sessions/agents";
import { isReady } from "../../../sessions/starting";
import { besideLine } from "../../text-size";
import { agentStatusClasses } from "./classes";

type AgentStatusProperties = {
	agent: Agent;

	/** Whether it stands among other agents, so that it says which one it is. */
	named?: boolean;

	/** Whether it stands in a button, where the person can select nothing. */
	inButton?: boolean;
};

/** The state of an agent in words, with its name where it stands among others. */
function nameState(agent: Agent, isNamed?: boolean): string {
	const state = isReady(agent) ? t("agent.states.ready") : nameNeed(agent);

	return isNamed ? t("agent.stateOf", { agent: agent.name, state }) : state;
}

/** The hint of an agent that cannot start, without the marks of its commands. */
const plainHint = (agent: Agent) => (isReady(agent) ? undefined : agent.hint?.replaceAll("`", ""));

/** What an `AgentStatus` in a button says, for the name of that button. */
export const describeStatus = (agent: Agent, isNamed?: boolean): string[] =>
	[nameState(agent, isNamed), plainHint(agent)].filter((text) => text !== undefined);

/** Whether an agent can start, and otherwise what the person can do about it, in the words of its plugin. */
export function AgentStatus(properties: AgentStatusProperties) {
	const canStart = () => isReady(properties.agent);
	const classes = () => agentStatusClasses({ ready: canStart(), touch: !platform.desktop });

	return (
		<View class={classes().base()}>
			<View class={classes().state()}>
				<View class={classes().iconPlace()} style={besideLine(20)}>
					<Icon glyph={canStart() ? circleCheckIcon : triangleAlertIcon} size={12} class={classes().stateIcon()} />
				</View>
				<Text class={classes().stateText()}>{nameState(properties.agent, properties.named)}</Text>
			</View>
			<If when={canStart() ? undefined : properties.agent.hint}>
				{(hint) =>
					properties.inButton ? (
						<Text class={classes().hint()}>{plainHint(properties.agent)}</Text>
					) : (
						// The commands in it are for a terminal, so the person can copy them.
						<TextView markdown={hint()} selectable class={classes().hint()} classes={{ code: classes().code() }} />
					)
				}
			</If>
		</View>
	);
}
