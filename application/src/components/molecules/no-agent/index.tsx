import type { ModelChoice } from "../../../sessions/choices";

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
	choice: ModelChoice;

	/** The person had the host look for the agents again. */
	onRefresh: () => void;
};

/** Says over the composer that no agent can start, what each one needs, and has the host look for them again. */
export function NoAgent(properties: NoAgentProperties) {
	const classes = () => noAgentClasses();

	// A live region would say nothing, because it shows together with its text.
	effect(() => {
		untracked(() => announce(`${t("noAgent.title")}. ${t("noAgent.text")}`));
	});

	return (
		<View testID="noAgent" class={classes().base()}>
			<View class={classes().texts()}>
				<Text role="header" accessibilityLevel={2} class={classes().title()}>
					{t("noAgent.title")}
				</Text>
				<Text class={classes().text()}>{t("noAgent.text")}</Text>
			</View>
			<View class={classes().agents()}>
				<Each of={properties.choice.agents} key={(agent) => agent.identifier}>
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
			<If when={properties.choice.refresh}>
				{(refresh) => (
					<RefreshAgents
						variant="primary"
						refresh={{
							isRunning: refresh().isRunning,
							run: () => {
								refresh().run();
								properties.onRefresh();
							},
						}}
						class={classes().button()}
					/>
				)}
			</If>
		</View>
	);
}
