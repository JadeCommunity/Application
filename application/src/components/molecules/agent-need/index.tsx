import type { Agent } from "jade-client";

import { Text, View } from "nsh";
import { TextView } from "nsh/base";

import { nameNeed } from "../../../sessions/agents";
import { agentNeedClasses } from "./classes";

type AgentNeedProperties = {
	/** An agent that cannot start. */
	agent: Agent;
	class?: string;
};

/** Why an agent cannot start, and what the person can do about it, in the words of its plugin. */
export function AgentNeed(properties: AgentNeedProperties) {
	const classes = () => agentNeedClasses();

	return (
		<View class={classes().base({ class: properties.class })}>
			<Text class={classes().state()}>{nameNeed(properties.agent)}</Text>
			<If when={properties.agent.hint}>
				{(hint) => (
					// The commands in it are for a terminal, so the person can copy them.
					<TextView markdown={hint()} selectable class={classes().hint()} classes={{ code: classes().code() }} />
				)}
			</If>
		</View>
	);
}
