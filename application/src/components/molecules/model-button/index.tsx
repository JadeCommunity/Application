import type { ModelChoice } from "../../../sessions/choices";
import type { Agent } from "jade-client";
import type { MenuButtonItem } from "nsh/base";

import { Icon } from "@jade/components/icon";
import { SegmentedList, SegmentedListItem } from "@jade/components/segmented-list";
import { chevronDownIcon, terminalIcon } from "@jade/icons";
import { signal, Text, View } from "nsh";
import { t } from "nsh/i18n";

import { findAgent } from "../../../sessions/agents";
import { isReady } from "../../../sessions/starting";
import { AgentMark } from "../../atoms/agent-mark";
import { SystemButton } from "../../atoms/system-button";
import { AgentNeed } from "../agent-need";
import { ChoiceSheet } from "../choice-sheet";
import { RefreshAgents } from "../refresh-agents";
import { modelButtonClasses } from "./classes";

const EFFORT = "effort/";

type ModelButtonProperties = {
	choice: ModelChoice;

	/** Tells how wide the button is with the whole name, in points. */
	onWidth?: (points: number) => void;

	/** Where it sits in its parent, as classes of layout. */
	class?: string;
};

function menuOfEfforts({ efforts, effort }: ModelChoice): MenuButtonItem[] {
	return efforts.map((level) => ({
		id: EFFORT + level.value,
		label: level.name,
		checked: level.value === effort?.value,
	}));
}

/** The model that answers and its effort on a phone, in one button that opens a sheet with both (D-0140). */
export function ModelButton(properties: ModelButtonProperties) {
	const isOpen = signal(false);

	const name = () => {
		const { model, effort } = properties.choice;

		if (!model) return t("modelPicker.none");

		return effort ? t("modelPicker.name", { model: model.name, effort: effort.name }) : model.name;
	};

	return (
		<>
			<SystemButton
				testID="modelPicker"
				tone="quiet"
				label={t("modelPicker.label", { name: name() })}
				title={properties.choice.model?.name ?? t("modelPicker.none")}
				detail={properties.choice.effort?.name}
				onWidth={properties.onWidth}
				class={properties.class}
				onPress={() => isOpen.set(true)}
			/>
			<ChoiceSheet title={t("modelPicker.models")} open={isOpen()} onClose={() => isOpen.set(false)}>
				<Choices choice={properties.choice} />
			</ChoiceSheet>
		</>
	);
}

/** The effort beside its name, and under it the models of each agent. Picking one picks its agent (D-0101). */
function Choices(properties: Pick<ModelButtonProperties, "choice">) {
	const classes = () => modelButtonClasses();

	return (
		<>
			<If when={properties.choice.model}>
				<View class={classes().effort()}>
					<View class={classes().texts()}>
						<Text class={classes().title()}>{t("modelPicker.effort")}</Text>
						<If when={properties.choice.efforts.length === 0}>
							<Text class={classes().name()}>{t("modelPicker.withoutEffort")}</Text>
						</If>
					</View>
					<If when={properties.choice.efforts.length > 0}>
						<SystemButton
							testID="effort"
							tone="quiet"
							label={t("modelPicker.effort")}
							title={properties.choice.effort?.name ?? t("modelPicker.none")}
							symbol="chevron.up.chevron.down"
							glyph={chevronDownIcon}
							menu={menuOfEfforts(properties.choice)}
							onSelect={(item) => properties.choice.pickEffort(item.slice(EFFORT.length))}
						/>
					</If>
				</View>
			</If>
			<Each of={properties.choice.agents} key={(agent) => agent.identifier}>
				{(agent) => <Models agent={agent()} choice={properties.choice} />}
			</Each>
			<If when={properties.choice.agents.every(isReady) ? undefined : properties.choice.refresh}>
				{(refresh) => <RefreshAgents refresh={refresh()} class={classes().refresh()} />}
			</If>
		</>
	);
}

type ModelsProperties = { agent: Agent; choice: ModelChoice };

function Models(properties: ModelsProperties) {
	const classes = () => modelButtonClasses();
	const mark = () => findAgent(properties.agent.identifier);

	return (
		<View class={classes().agent()}>
			<View class={classes().heading()}>
				<If when={mark() !== "unknown"} else={<Icon glyph={terminalIcon} size={16} />}>
					<AgentMark agent={mark()} />
				</If>
				<Text role="header" accessibilityLevel={2} class={classes().name()}>
					{properties.agent.name}
				</Text>
			</View>
			<If when={isReady(properties.agent)} else={<AgentNeed agent={properties.agent} class={classes().need()} />}>
				<SegmentedList singleChoice label={properties.agent.name}>
					<Each of={properties.agent.models} key={(model) => model.value}>
						{(model) => (
							<SegmentedListItem
								title={model().name}
								checked={
									properties.agent.identifier === properties.choice.agent &&
									model().value === properties.choice.model?.value
								}
								onChange={() => properties.choice.pickModel(properties.agent, model())}
							/>
						)}
					</Each>
				</SegmentedList>
			</If>
		</View>
	);
}
