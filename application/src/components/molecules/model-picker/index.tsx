import type { ModelChoice } from "../../../sessions/choices";
import type { HostAgent } from "jade-client";
import type { ViewRef } from "nsh";

import { Button } from "@jade/components/button";
import { Icon } from "@jade/components/icon";
import { checkIcon, terminalIcon } from "@jade/icons";
import { Scroll, signal, Text, View } from "nsh";
import { Popover, Radio, RadioGroup, TextView } from "nsh/base";
import { t } from "nsh/i18n";

import { findAgent } from "../../../sessions/agents";
import { isReady } from "../../../sessions/starting";
import { AgentMark } from "../../atoms/agent-mark";
import { createPickerRoom, PICKER_MARGIN } from "../../picker-room";
import { PickerButton } from "../picker-button";
import { modelPickerClasses } from "./classes";

type ModelPickerProperties = {
	choice: ModelChoice;

	/** The side of the button where the panel opens. */
	placement: "top" | "bottom";
};

/**
 * The model that answers and its effort, in one button and one panel (D-0140). The panel stays open after a choice, so
 * that the effort can follow the model.
 */
export function ModelPicker(properties: ModelPickerProperties) {
	let picked: ViewRef | undefined;

	const isOpen = signal(false);
	const { room, place } = createPickerRoom();
	const classes = () => modelPickerClasses();

	const name = () => {
		const { model, effort } = properties.choice;

		if (!model) return t("modelPicker.none");

		return effort ? t("modelPicker.name", { model: model.name, effort: effort.name }) : model.name;
	};

	return (
		<Popover
			placement={properties.placement}
			align="end"
			offset={6}
			margin={PICKER_MARGIN}
			class={classes().place()}
			popupClass={classes().popup()}
			popupStyle={{ maxHeight: room() }}
			popupEndingClass={classes().popupEnding()}
			onOpenChange={({ open }) => isOpen.set(open)}
			onOpen={() => picked?.focus()}
			onPosition={place}
			trigger={
				<PickerButton
					testID="modelPicker"
					label={t("modelPicker.label", { name: name() })}
					open={isOpen()}
					placement={properties.placement}
					align="end"
				>
					<AgentMark agent={findAgent(properties.choice.agent)} />
					<Text class={classes().name()}>{properties.choice.model?.name ?? t("modelPicker.none")}</Text>
					<If when={properties.choice.effort}>
						{(effort) => <Text class={classes().effort()}>{`· ${effort().name}`}</Text>}
					</If>
				</PickerButton>
			}
		>
			<Scroll fadingEdgeLength={12} class={classes().list()}>
				<Models choice={properties.choice} onPicked={(element) => (picked = element)} />
				<If when={properties.choice.agents.every(isReady) ? undefined : properties.choice.refresh}>
					{(refresh) => (
						<Button
							// It is not disabled while the host looks, because that would take the focus of the keyboard away.
							label={t(refresh().isRunning ? "modelPicker.refreshing" : "modelPicker.refresh")}
							class={classes().refresh()}
							onPress={refresh().run}
						/>
					)}
				</If>
			</Scroll>
			<Efforts choice={properties.choice} />
		</Popover>
	);
}

type ModelsProperties = {
	choice: ModelChoice;

	/** Takes the row of the model that is picked. */
	onPicked: (element: ViewRef) => void;
};

/** The models of each agent. Picking one picks its agent (D-0101). */
function Models(properties: ModelsProperties) {
	const classes = () => modelPickerClasses();

	return (
		<RadioGroup axis="vertical" accessibilityLabel={t("modelPicker.models")} class={classes().models()}>
			<Each of={properties.choice.agents} key={(agent) => agent.identifier}>
				{(agent) => (
					<View>
						<View class={classes().heading()}>
							<If when={findAgent(agent().identifier) !== "unknown"} else={<Icon glyph={terminalIcon} size={13} />}>
								<AgentMark agent={findAgent(agent().identifier)} />
							</If>
							<Text class={classes().agent()}>{agent().name}</Text>
						</View>
						<Each of={agent().models} key={(model) => model.value}>
							{(model) => {
								const isPicked = () =>
									agent().identifier === properties.choice.agent && model().value === properties.choice.model?.value;

								return (
									<Radio
										ref={(element) => {
											if (isPicked()) properties.onPicked(element);
										}}
										checked={isPicked()}
										disabled={!isReady(agent())}
										class={classes().model()}
										onChange={() => properties.choice.pickModel(agent(), model())}
									>
										<Text class={classes().title()}>{model().name}</Text>
										<Icon glyph={checkIcon} size={14} class={classes().check()} />
									</Radio>
								);
							}}
						</Each>
						<If when={!isReady(agent())}>
							<View class={classes().need()}>
								<Text class={classes().state()}>{t(`modelPicker.states.${stateOf(agent())}`)}</Text>
								<If when={agent().hint}>
									{(hint) => (
										// The commands in it are for a terminal, so the person can copy them.
										<TextView
											markdown={hint()}
											selectable
											class={classes().hint()}
											classes={{ code: classes().code() }}
										/>
									)}
								</If>
							</View>
						</If>
					</View>
				)}
			</Each>
		</RadioGroup>
	);
}

/** Why an agent cannot start. */
function stateOf({ state }: HostAgent): "missing" | "signInRequired" | "versionUnsupported" | "unknown" {
	return state === "ready" ? "unknown" : state;
}

type EffortsProperties = {
	choice: ModelChoice;
};

/** How much the model reasons, or that it gives no choice. */
function Efforts(properties: EffortsProperties) {
	const classes = () => modelPickerClasses();

	return (
		<View class={classes().efforts()}>
			<Text class={classes().agent()}>{t("modelPicker.effort")}</Text>
			<If
				when={properties.choice.efforts.length > 0}
				else={<Text class={classes().without()}>{t("modelPicker.withoutEffort")}</Text>}
			>
				<RadioGroup axis="horizontal" accessibilityLabel={t("modelPicker.effort")} class={classes().levels()}>
					<Each of={properties.choice.efforts} key={(level) => level.value}>
						{(level) => (
							<Radio
								checked={level().value === properties.choice.effort?.value}
								class={classes().level()}
								onChange={() => properties.choice.pickEffort(level().value)}
							>
								<Text class={classes().levelName()}>{level().name}</Text>
							</Radio>
						)}
					</Each>
				</RadioGroup>
			</If>
		</View>
	);
}
