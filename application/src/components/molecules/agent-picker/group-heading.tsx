import type { ModelGroup } from "../../../sessions/model-lines";

import { Icon } from "@jade/components/icon";
import { chevronRightIcon, terminalIcon } from "@jade/icons";
import { platform, Text, View } from "nsh";
import { t } from "nsh/i18n";

import { findAgent, nameNeed } from "../../../sessions/agents";
import { formatCount } from "../../../sessions/format";
import { isReady } from "../../../sessions/starting";
import { AgentMark } from "../../atoms/agent-mark";
import { StarMark } from "../../atoms/star-mark";
import { groupHeadingClasses } from "./heading-classes";

const MARK = platform.desktop ? 13 : 16;

type GroupHeadingProperties = {
	group: ModelGroup;

	/** A search folds nothing, so its headings have no chevron and answer no press. */
	isFixed: boolean;

	/** The arrows or the pointer are on it. Only a desktop has that. */
	isMarked?: boolean;

	onMark?: () => void;
	onFold: (isFolded: boolean) => void;
};

/** How the heading of a group is called, for screen readers too. */
export function nameGroup({ agent, count }: ModelGroup): string {
	const need = agent && !isReady(agent) ? nameNeed(agent) : undefined;

	return [agent?.name ?? t("agentPicker.favorites"), formatCount(count), need].filter(Boolean).join(", ");
}

/**
 * The agent over its models, or the favorites, which a press folds. It stays at the top while its models scroll, so that a
 * long list always says whose they are.
 */
export function GroupHeading(properties: GroupHeadingProperties) {
	const classes = () =>
		groupHeadingClasses({
			touch: !platform.desktop,
			isMarked: properties.isMarked,
			isOpen: properties.group.isOpen,
			isFixed: properties.isFixed,
		});

	const need = () => {
		const { agent } = properties.group;

		return agent && !isReady(agent) ? nameNeed(agent) : undefined;
	};

	return (
		<View class={classes().base()}>
			<View
				testID={`group-${properties.group.identifier}`}
				role={properties.isFixed ? "header" : "button"}
				accessible
				accessibilityLabel={nameGroup(properties.group)}
				accessibilityState={{ expanded: properties.isFixed ? undefined : properties.group.isOpen }}
				focusable={false}
				disabled={properties.isFixed}
				class={classes().heading()}
				onMouseMove={() => properties.onMark?.()}
				onPress={() => properties.onFold(properties.group.isOpen)}
			>
				<If when={properties.group.agent?.identifier} else={<StarMark isFilled />}>
					{(agent) => (
						<If when={findAgent(agent()) !== "unknown"} else={<Icon glyph={terminalIcon} size={MARK} />}>
							<AgentMark agent={findAgent(agent())} size={MARK} />
						</If>
					)}
				</If>
				<Text class={classes().label()}>{properties.group.agent?.name ?? t("agentPicker.favorites")}</Text>
				<Text class={classes().count()}>{formatCount(properties.group.count)}</Text>
				<Text class={classes().need()}>{need() ?? ""}</Text>
				<If when={!properties.isFixed}>
					<Icon glyph={chevronRightIcon} size={14} class={classes().chevron()} />
				</If>
			</View>
		</View>
	);
}
