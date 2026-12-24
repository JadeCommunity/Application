import type { HostAgent } from "jade-client";

import { Text, View } from "nsh";
import { TextView } from "nsh/base";
import { t } from "nsh/i18n";

import { agentNeedClasses } from "./classes";

type AgentNeedProperties = {
	/** An agent that cannot start. */
	agent: HostAgent;
	class?: string;
};

/** Why an agent cannot start, and what the person can do about it, in the words of its plugin. */
export function AgentNeed(properties: AgentNeedProperties) {
	const classes = () => agentNeedClasses();
	const state = () => (properties.agent.state === "ready" ? "unknown" : properties.agent.state);

	return (
		<View class={classes().base({ class: properties.class })}>
			<Text class={classes().state()}>{t(`modelPicker.states.${state()}`)}</Text>
			<If when={properties.agent.hint}>
				{(hint) => (
					// The commands in it are for a terminal, so the person can copy them.
					<TextView markdown={hint()} selectable class={classes().hint()} classes={{ code: classes().code() }} />
				)}
			</If>
		</View>
	);
}
