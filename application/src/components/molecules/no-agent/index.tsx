import type { AgentRefresh } from "../../../sessions/choices";
import type { HostAgent } from "jade-client";

import { Button } from "@jade/components/button";
import { Icon } from "@jade/components/icon";
import { terminalIcon } from "@jade/icons";
import { announce, effect, Text, untracked, View } from "nsh";
import { t } from "nsh/i18n";

import { findAgent } from "../../../sessions/agents";
import { AgentMark } from "../../atoms/agent-mark";
import { AgentNeed } from "../agent-need";
import { RefreshAgents } from "../refresh-agents";
import { noAgentClasses } from "./classes";

type NoAgentProperties = {
	/** The agents of the host, none of which can start. A host whose plugins brought none has an empty list. */
	agents: readonly HostAgent[];

	refresh: AgentRefresh;
	onOpenPlugins: () => void;
};

/**
 * Says over the composer that no agent can start, what each one needs, and has the host look for them again. When the host
 * has none at all, looking again finds nothing, so it leads to the plugins, which say why.
 */
export function NoAgent(properties: NoAgentProperties) {
	const classes = () => noAgentClasses();
	const hasAgents = () => properties.agents.length > 0;
	const title = () => t(hasAgents() ? "noAgent.title" : "noAgent.none.title");
	const text = () => t(hasAgents() ? "noAgent.text" : "noAgent.none.text");

	// A live region would say nothing, because it shows together with its text.
	effect(() => {
		untracked(() => announce(`${title()}. ${text()}`));
	});

	return (
		<View testID="noAgent" class={classes().base()}>
			<View class={classes().texts()}>
				<Text role="header" accessibilityLevel={2} class={classes().title()}>
					{title()}
				</Text>
				<Text class={classes().text()}>{text()}</Text>
			</View>
			<If
				when={hasAgents()}
				else={
					<Button
						variant="primary"
						label={t("settings.plugins.open")}
						class={classes().button()}
						onPress={properties.onOpenPlugins}
					/>
				}
			>
				<View class={classes().agents()}>
					<Each of={properties.agents} key={(agent) => agent.identifier}>
						{(agent) => (
							<View class={classes().agent()}>
								<View class={classes().mark()}>
									<If when={findAgent(agent().identifier) !== "unknown"} else={<Icon glyph={terminalIcon} size={13} />}>
										<AgentMark agent={findAgent(agent().identifier)} />
									</If>
								</View>
								<View class={classes().details()}>
									<Text class={classes().name()}>{agent().name}</Text>
									<AgentNeed agent={agent()} />
								</View>
							</View>
						)}
					</Each>
				</View>
				<RefreshAgents variant="primary" refresh={properties.refresh} class={classes().button()} />
			</If>
		</View>
	);
}
