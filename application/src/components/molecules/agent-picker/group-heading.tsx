import type { ModelHeading } from "../../../sessions/model-lines";

import { Icon } from "@jade/components/icon";
import { chevronDownIcon, chevronRightIcon, terminalIcon } from "@jade/icons";
import { Text, View } from "nsh";
import { t } from "nsh/i18n";

import { findAgent, nameNeed } from "../../../sessions/agents";
import { isReady } from "../../../sessions/starting";
import { AgentMark } from "../../atoms/agent-mark";
import { StarMark } from "../../atoms/star-mark";
import { agentPickerClasses } from "./classes";

type GroupHeadingProperties = { heading: ModelHeading };

/** The agent over its models in one list with every agent. */
export function GroupHeading(properties: GroupHeadingProperties) {
	const classes = () => agentPickerClasses();
	const agent = () => properties.heading.agent;
	const need = () => {
		const shown = agent();

		return shown && !isReady(shown) ? nameNeed(shown) : undefined;
	};

	return (
		<View class={classes().heading()}>
			<If when={agent()} else={<StarMark isFilled />}>
				{(shown) => (
					<If when={findAgent(shown().identifier) !== "unknown"} else={<Icon glyph={terminalIcon} size={13} />}>
						<AgentMark agent={findAgent(shown().identifier)} />
					</If>
				)}
			</If>
			<Text class={classes().headingName()}>{agent()?.name ?? t("agentPicker.favorites")}</Text>
			<If when={need()}>{(text) => <Text class={classes().headingNeed()}>{text()}</Text>}</If>
			<Text class={classes().headingCount()}>{String(properties.heading.count)}</Text>
			<Icon
				glyph={properties.heading.isOpen ? chevronDownIcon : chevronRightIcon}
				size={12}
				class={classes().headingSign()}
			/>
		</View>
	);
}
