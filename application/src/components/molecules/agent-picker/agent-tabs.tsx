import type { Agent } from "jade-client";

import { Icon } from "@jade/components/icon";
import { Tooltip } from "@jade/components/tooltip";
import { terminalIcon } from "@jade/icons";
import { Text, View } from "nsh";
import { Radio, RadioGroup } from "nsh/base";
import { t } from "nsh/i18n";

import { findAgent } from "../../../sessions/agents";
import { FAVORITES } from "../../../sessions/model-lines";
import { AgentMark } from "../../atoms/agent-mark";
import { StarMark } from "../../atoms/star-mark";
import { agentPickerClasses } from "./classes";
import { nameTab } from "./describe";

type AgentTabsProperties = {
	agents: readonly Agent[];

	/** The agent whose models show, or the favorites. There is none while a search looks in all of them. */
	tab: string | undefined;
	onChange: (tab: string) => void;
};

/** The favorites and the agents as a row of marks, one of which says whose models the list has, with its name at the end. */
export function AgentTabs(properties: AgentTabsProperties) {
	const classes = () => agentPickerClasses();

	return (
		<View class={classes().tabs()}>
			<RadioGroup axis="horizontal" accessibilityLabel={t("agentPicker.agents")} class="flex-row gap-0.5">
				<AgentTab {...properties} of={FAVORITES} />
				<Each of={[...properties.agents]} key={(agent) => agent.identifier}>
					{(agent) => <AgentTab {...properties} of={agent().identifier} />}
				</Each>
			</RadioGroup>
			<Text accessibilityElementsHidden class={classes().tabName()}>
				{properties.tab === undefined ? t("agentPicker.everyAgent") : nameTab(properties.agents, properties.tab)}
			</Text>
		</View>
	);
}

type AgentTabProperties = AgentTabsProperties & {
	/** The agent that it stands for, or the favorites. */
	of: string;
};

/** The mark of one agent, or the star of the favorites. */
function AgentTab(properties: AgentTabProperties) {
	const name = () => nameTab(properties.agents, properties.of);
	const tooltip = <Tooltip label={name()} placement="top" />;

	return (
		<Radio
			testID={`agent-${properties.of}`}
			checked={properties.tab === properties.of}
			accessibilityLabel={name()}
			tooltip={tooltip}
			class={agentPickerClasses().tab()}
			onChange={() => properties.onChange(properties.of)}
		>
			<If when={properties.of !== FAVORITES} else={<StarMark isFilled />}>
				<If when={findAgent(properties.of) !== "unknown"} else={<Icon glyph={terminalIcon} size={14} />}>
					<AgentMark agent={findAgent(properties.of)} />
				</If>
			</If>
		</Radio>
	);
}
