import type { Agent } from "jade-client";

import { Icon } from "@jade/components/icon";
import { terminalIcon } from "@jade/icons";
import { Text, View } from "nsh";
import { Radio, RadioGroup } from "nsh/base";
import { t } from "nsh/i18n";

import { findAgent } from "../../../sessions/agents";
import { FAVORITES } from "../../../sessions/model-lines";
import { AgentMark } from "../../atoms/agent-mark";
import { StarMark } from "../../atoms/star-mark";
import { nameTab } from "../agent-picker/describe";
import { agentSheetClasses } from "./classes";

/** How large a mark is in the place for a finger, in points. */
const MARK = 18;

type SheetTabsProperties = {
	agents: readonly Agent[];

	/** The agent whose models show, or the favorites. There is none while a search looks in all of them. */
	tab: string | undefined;
	onChange: (tab: string) => void;
};

/** The row of the agents in the panel of a desktop, with the room of a finger for each. */
export function SheetTabs(properties: SheetTabsProperties) {
	const classes = () => agentSheetClasses();

	return (
		<View class={classes().tabs()}>
			<RadioGroup axis="horizontal" accessibilityLabel={t("agentPicker.agents")} class="flex-row gap-1">
				<SheetTab {...properties} of={FAVORITES} />
				<Each of={[...properties.agents]} key={(agent) => agent.identifier}>
					{(agent) => <SheetTab {...properties} of={agent().identifier} />}
				</Each>
			</RadioGroup>
			<Text accessibilityElementsHidden class={classes().tabName()}>
				{properties.tab === undefined ? t("agentPicker.everyAgent") : nameTab(properties.agents, properties.tab)}
			</Text>
		</View>
	);
}

type SheetTabProperties = SheetTabsProperties & {
	/** The agent that it stands for, or the favorites. */
	of: string;
};

function SheetTab(properties: SheetTabProperties) {
	return (
		<Radio
			testID={`agent-${properties.of}`}
			checked={properties.tab === properties.of}
			accessibilityLabel={nameTab(properties.agents, properties.of)}
			class={agentSheetClasses().tab()}
			onChange={() => properties.onChange(properties.of)}
		>
			<If when={properties.of !== FAVORITES} else={<StarMark isFilled />}>
				<If when={findAgent(properties.of) !== "unknown"} else={<Icon glyph={terminalIcon} size={MARK} />}>
					<AgentMark agent={findAgent(properties.of)} size={MARK} />
				</If>
			</If>
		</Radio>
	);
}
