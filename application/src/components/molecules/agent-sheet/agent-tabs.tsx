import type { Agent } from "jade-client";
import type { ScrollRef } from "nsh";

import { Icon } from "@jade/components/icon";
import { terminalIcon } from "@jade/icons";
import { Scroll, signal, Text, View } from "nsh";
import { Radio, RadioGroup } from "nsh/base";
import { t } from "nsh/i18n";

import { findAgent } from "../../../sessions/agents";
import { FAVORITES } from "../../../sessions/model-lines";
import { isReady } from "../../../sessions/starting";
import { AgentMark } from "../../atoms/agent-mark";
import { StarMark } from "../../atoms/star-mark";
import { nameTab } from "../agent-picker/describe";
import { tabsVariant } from "../agent-picker/tabs-variant";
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
	return (
		<If when={tabsVariant() === "today"} else={<NamedTabs {...properties} />}>
			<MarkTabs {...properties} />
		</If>
	);
}

/** The drawings with a name in the row: that of the chosen one beside its mark, or those of all without a mark. */
function NamedTabs(properties: SheetTabsProperties) {
	const classes = () => agentSheetClasses();
	let scroll: ScrollRef | undefined;
	const width = signal(Infinity);
	const place = (end: number) =>
		queueMicrotask(() => {
			if (end > width()) scroll?.scrollTo({ x: end - width() + 32, animated: false });
		});

	return (
		<Scroll
			ref={(element) => (scroll = element)}
			horizontal
			onLayout={({ bounds }) => width.set(bounds.size.width)}
			class={classes().tabsScroll()}
		>
			<RadioGroup axis="horizontal" accessibilityLabel={t("agentPicker.agents")} class={classes().tabsInside()}>
				<NamedTab {...properties} of={FAVORITES} onPlace={place} />
				<View class={classes().divider()} />
				<Each of={[...properties.agents]} key={(agent) => agent.identifier}>
					{(agent) => <NamedTab {...properties} of={agent().identifier} onPlace={place} />}
				</Each>
			</RadioGroup>
		</Scroll>
	);
}

type NamedTabProperties = SheetTabProperties & { onPlace: (end: number) => void };

function NamedTab(properties: NamedTabProperties) {
	const classes = () => agentSheetClasses();
	const agent = () => properties.agents.find(({ identifier }) => identifier === properties.of);
	const isChosen = () => properties.tab === properties.of;
	const hasEvery = () => tabsVariant() === "every";
	const cannotStart = () => {
		const shown = agent();

		return shown !== undefined && !isReady(shown);
	};
	const look = () => {
		if (hasEvery()) return classes().tabWord();

		return isChosen() ? classes().tabChosen() : classes().tab();
	};

	return (
		<Radio
			testID={`agent-${properties.of}`}
			checked={isChosen()}
			accessibilityLabel={nameTab(properties.agents, properties.of)}
			class={look()}
			onLayout={({ bounds }) => {
				if (isChosen()) properties.onPlace(bounds.origin.x + bounds.size.width);
			}}
			onChange={() => properties.onChange(properties.of)}
		>
			<If when={!hasEvery()}>
				<View class={cannotStart() && !isChosen() ? classes().tabDim() : ""}>
					<If when={properties.of !== FAVORITES} else={<StarMark isFilled />}>
						<If when={findAgent(properties.of) !== "unknown"} else={<Icon glyph={terminalIcon} size={MARK} />}>
							<AgentMark agent={findAgent(properties.of)} size={MARK} />
						</If>
					</If>
				</View>
			</If>
			<If when={hasEvery() || isChosen()}>
				<Text class={classes().tabText()}>{agent()?.name ?? t("agentPicker.favorites")}</Text>
			</If>
		</Radio>
	);
}

function MarkTabs(properties: SheetTabsProperties) {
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
