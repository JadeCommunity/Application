import type { Agent } from "jade-client";

import { Icon } from "@jade/components/icon";
import { Tooltip } from "@jade/components/tooltip";
import { terminalIcon } from "@jade/icons";
import { Text, View } from "nsh";
import { Radio, RadioGroup } from "nsh/base";
import { t } from "nsh/i18n";

import { findAgent, nameNeed } from "../../../sessions/agents";
import { FAVORITES } from "../../../sessions/model-lines";
import { isReady } from "../../../sessions/starting";
import { AgentMark } from "../../atoms/agent-mark";
import { StarMark } from "../../atoms/star-mark";
import { agentPickerClasses } from "./classes";

type AgentTabsProperties = {
	agents: readonly Agent[];

	/** The agent whose models show, or the favorites. There is none while a search looks in all of them. */
	tab: string | undefined;
	onChange: (tab: string) => void;
};

/** The favorites and the agents as a row of marks, one of which says whose models the list has, with its name at the end. */
export function AgentTabs(properties: AgentTabsProperties) {
	const classes = () => agentPickerClasses();

	const nameOf = (tab: string) => {
		const agent = properties.agents.find(({ identifier }) => identifier === tab);

		if (!agent) return t("agentPicker.favorites");

		return isReady(agent) ? agent.name : `${agent.name} · ${nameNeed(agent)}`;
	};

	const drawTab = (tab: string) => (
		<Radio
			testID={`agent-${tab}`}
			checked={properties.tab === tab}
			accessibilityLabel={nameOf(tab)}
			tooltip={<Tooltip label={nameOf(tab)} placement="top" />}
			class={classes().tab()}
			onChange={() => properties.onChange(tab)}
		>
			<If when={tab !== FAVORITES} else={<StarMark isFilled />}>
				<If when={findAgent(tab) !== "unknown"} else={<Icon glyph={terminalIcon} size={14} />}>
					<AgentMark agent={findAgent(tab)} />
				</If>
			</If>
		</Radio>
	);

	return (
		<View class={classes().tabs()}>
			<RadioGroup axis="horizontal" accessibilityLabel={t("agentPicker.agents")} class="flex-row gap-0.5">
				{drawTab(FAVORITES)}
				<Each of={[...properties.agents]} key={(agent) => agent.identifier}>
					{(agent) => drawTab(agent().identifier)}
				</Each>
			</RadioGroup>
			<Text accessibilityElementsHidden class={classes().tabName()}>
				{properties.tab === undefined ? t("agentPicker.everyAgent") : nameOf(properties.tab)}
			</Text>
		</View>
	);
}
