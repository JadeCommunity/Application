import type { Agent } from "jade-client";
import type { ScrollRef } from "nsh";

import { Icon } from "@jade/components/icon";
import { Tooltip } from "@jade/components/tooltip";
import { terminalIcon } from "@jade/icons";
import { Scroll, signal, Text, View } from "nsh";
import { Radio, RadioGroup } from "nsh/base";
import { t } from "nsh/i18n";

import { findAgent, nameNeed } from "../../../sessions/agents";
import { FAVORITES } from "../../../sessions/model-lines";
import { isReady } from "../../../sessions/starting";
import { AgentMark } from "../../atoms/agent-mark";
import { StarMark } from "../../atoms/star-mark";
import { agentPickerClasses } from "./classes";
import { nameTab } from "./describe";
import { tabsVariant } from "./tabs-variant";

type AgentTabsProperties = {
	agents: readonly Agent[];

	/** The agent whose models show, or the favorites. There is none while a search looks in all of them. */
	tab: string | undefined;
	onChange: (tab: string) => void;
};

/** The favorites and the agents as a row of marks, one of which says whose models the list has, with its name at the end. */
export function AgentTabs(properties: AgentTabsProperties) {
	return (
		<If
			when={tabsVariant() === "today"}
			else={<If when={tabsVariant() !== "list"}>{() => <NamedTabs {...properties} />}</If>}
		>
			<MarkTabs {...properties} />
		</If>
	);
}

/** The drawings with a name in the row: that of the chosen one beside its mark, or those of all without a mark. */
function NamedTabs(properties: AgentTabsProperties) {
	const classes = () => agentPickerClasses();
	const hasEvery = () => tabsVariant() === "every";
	let scroll: ScrollRef | undefined;
	const width = signal(Infinity);

	/** Brings the chosen one in sight as the row shows. The keyboard does so by itself. */
	const place = (end: number) =>
		queueMicrotask(() => {
			if (end > width()) scroll?.scrollTo({ x: end - width() + 24, animated: false });
		});

	const row = (
		<RadioGroup axis="horizontal" accessibilityLabel={t("agentPicker.agents")} class={classes().tabsInside()}>
			<NamedTab {...properties} of={FAVORITES} onPlace={place} />
			<View class={classes().divider()} />
			<Each of={[...properties.agents]} key={(agent) => agent.identifier}>
				{(agent) => <NamedTab {...properties} of={agent().identifier} onPlace={place} />}
			</Each>
			<If when={properties.tab === undefined && !hasEvery()}>
				<Text accessibilityElementsHidden class={classes().tabName()}>
					{t("agentPicker.everyAgent")}
				</Text>
			</If>
		</RadioGroup>
	);

	return (
		<If when={hasEvery()} else={<View class={classes().tabsScroll()}>{row}</View>}>
			<Scroll
				ref={(element) => (scroll = element)}
				horizontal
				onLayout={({ bounds }) => width.set(bounds.size.width)}
				fadingEdgeLength={16}
				class={classes().tabsScroll()}
			>
				{row}
			</Scroll>
		</If>
	);
}

type NamedTabProperties = AgentTabProperties & { onPlace: (end: number) => void };

function NamedTab(properties: NamedTabProperties) {
	const agent = () => properties.agents.find(({ identifier }) => identifier === properties.of);
	const isChosen = () => properties.tab === properties.of;
	const hasEvery = () => tabsVariant() === "every";
	const need = () => {
		const shown = agent();

		return shown && !isReady(shown) ? nameNeed(shown) : undefined;
	};
	const name = () => nameTab(properties.agents, properties.of);
	const tooltip = <Tooltip label={name()} placement="top" />;
	const classes = () => agentPickerClasses();
	const look = () => {
		if (hasEvery()) return classes().tabWord();

		return isChosen() ? classes().tabChosen() : classes().tab();
	};

	return (
		<Radio
			testID={`agent-${properties.of}`}
			checked={isChosen()}
			accessibilityLabel={name()}
			tooltip={tooltip}
			class={look()}
			onLayout={({ bounds }) => {
				if (isChosen()) properties.onPlace(bounds.origin.x + bounds.size.width);
			}}
			onChange={() => properties.onChange(properties.of)}
		>
			<If when={!hasEvery()}>
				<View class={need() && !isChosen() ? classes().tabDim() : ""}>
					<If when={properties.of !== FAVORITES} else={<StarMark isFilled />}>
						<If when={findAgent(properties.of) !== "unknown"} else={<Icon glyph={terminalIcon} size={14} />}>
							<AgentMark agent={findAgent(properties.of)} />
						</If>
					</If>
				</View>
			</If>
			<If when={hasEvery() || isChosen()}>
				<Text class={classes().tabText()}>{agent()?.name ?? t("agentPicker.favorites")}</Text>
			</If>
			<If when={isChosen() && !hasEvery() ? need() : undefined}>
				{(text) => <Text class={classes().tabNeed()}>{text()}</Text>}
			</If>
		</Radio>
	);
}

function MarkTabs(properties: AgentTabsProperties) {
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
