import type { ModeChoice, ModelChoice } from "../../../sessions/choices";
import type { InputRef, ViewRef } from "nsh";

import { Icon } from "@jade/components/icon";
import { shieldIcon, triangleAlertIcon } from "@jade/icons";
import { signal, Text, untracked, View, windowSize } from "nsh";
import { Popover } from "nsh/base";
import { t } from "nsh/i18n";

import { findAgent } from "../../../sessions/agents";
import { AgentMark } from "../../atoms/agent-mark";
import { createPickerRoom, PICKER_MARGIN } from "../../picker-room";
import { LevelSlider } from "../level-slider";
import { PickerButton } from "../picker-button";
import { agentPickerClasses } from "./classes";
import { describeChoices } from "./describe";
import { ModePart, WithoutModes } from "./mode-part";
import { createModelGroups, firstGroups } from "./model-groups";
import { ModelList } from "./model-list";
import { choosePlacing, countLines, listHeight, PANEL_OFFSET } from "./placing";

type AgentPickerProperties = {
	/** Without one, the panel has the permission mode alone. */
	model?: ModelChoice;

	/** What the agent may do without the person. An agent without modes has none. */
	mode?: ModeChoice;

	/** The side of the button where the panel opens. */
	placement: "top" | "bottom";
};

/**
 * What a session runs with: the model, its effort and the permission mode, in one button and one panel. A line takes its
 * model with the effort that it shows, so one press is enough for both, and the slider changes that of the model that is
 * taken. The panel stays open after a choice.
 */
export function AgentPicker(properties: AgentPickerProperties) {
	let button: ViewRef | undefined;
	let search: InputRef | undefined;
	let clearSearch: (() => void) | undefined;

	const isOpen = signal(false);
	const hasQuery = signal(false);
	const placing = signal<ReturnType<typeof choosePlacing>>();
	const { room, place } = createPickerRoom();
	const isUnrestricted = () => properties.mode?.mode?.unrestricted === true;
	const classes = () => agentPickerClasses({ unrestricted: isUnrestricted() });
	const modelName = () => (properties.model?.picking ?? properties.model)?.model?.name ?? t("modelPicker.none");
	const modeName = () => properties.mode?.mode?.name ?? t("modePicker.none");

	/** The agent without modes, while another one in the list has some. Its foot stays then, so that no line moves. */
	const without = () => {
		const { agents = [], agent } = properties.model ?? {};

		return agents.some(({ modes = [] }) => modes.length > 0)
			? agents.find(({ identifier }) => identifier === agent)?.name
			: undefined;
	};

	/** Opens the panel where its list has room. It needs the place of the button, which a wider window or a side moves. */
	const open = async () => {
		const frame = await button?.measure();
		const lines = properties.model && countLines(firstGroups(properties.model));

		if (frame && lines) {
			const top = frame.pagePosition.y;
			const windowHeight = windowSize().height;

			placing.set(
				choosePlacing(properties.placement, { top, bottom: top + frame.bounds.size.height, windowHeight }, lines),
			);
		}

		hasQuery.set(false);
		isOpen.set(true);
	};

	return (
		<Popover
			open={isOpen()}
			placement={placing()?.placement ?? properties.placement}
			align="end"
			offset={placing()?.offset ?? PANEL_OFFSET}
			margin={PICKER_MARGIN}
			class={classes().place()}
			popupClass={classes().popup()}
			popupStyle={{ maxHeight: room() }}
			popupEndingClass={classes().popupEnding()}
			// The first Escape empties a search, as in every search of the application.
			closeOnEscape={!hasQuery()}
			onCancel={() => clearSearch?.()}
			onOpenChange={({ open: opens }) => (opens ? void open() : isOpen.set(false))}
			onOpen={() => search?.focus()}
			onPosition={place}
			trigger={
				<PickerButton
					ref={(element) => (button = element)}
					testID="agentPicker"
					label={describeChoices(properties)}
					open={isOpen()}
					placement={properties.placement}
					align="end"
				>
					<If when={properties.model}>
						{(choice) => (
							<>
								<AgentMark agent={findAgent(choice().agent)} />
								<Text class={classes().name()}>{modelName()}</Text>
								<If when={choice().picking ? t("agentPicker.changing") : choice().effort?.name}>
									{(effort) => <Text class={classes().effort()}>{`· ${effort()}`}</Text>}
								</If>
							</>
						)}
					</If>
					<If when={properties.mode}>
						<View testID="modeMark" class={classes().mode()}>
							<Icon glyph={isUnrestricted() ? triangleAlertIcon : shieldIcon} size={13} class={classes().modeIcon()} />
							<Text class={classes().modeName()}>{modeName()}</Text>
						</View>
					</If>
				</PickerButton>
			}
		>
			<If when={properties.model}>
				{(choice) => (
					<>
						<Models
							choice={choice()}
							room={room()}
							searchRef={(input) => (search = input)}
							clearRef={(clear) => (clearSearch = clear)}
							onQueryChange={(isThere) => hasQuery.set(isThere)}
						/>
						<Effort choice={choice()} />
					</>
				)}
			</If>
			<If when={properties.mode} else={<If when={without()}>{(name) => <WithoutModes agent={name()} />}</If>}>
				{(choice) => <ModePart choice={choice()} />}
			</If>
		</Popover>
	);
}

type ModelsProperties = {
	choice: ModelChoice;

	/** How high the panel can be, in points. */
	room: number | undefined;
	searchRef: (input: InputRef) => void;
	clearRef: (clear: () => void) => void;
	onQueryChange: (hasQuery: boolean) => void;
};

/** The models in their groups. They are made each time that the panel opens, and keep what is folded until it closes. */
function Models(properties: ModelsProperties) {
	const groups = createModelGroups(() => properties.choice);
	const { most } = untracked(() => countLines(groups.groups()));

	return (
		<ModelList
			choice={properties.choice}
			groups={groups}
			height={listHeight(most, properties.room)}
			searchRef={properties.searchRef}
			clearRef={properties.clearRef}
			onQueryChange={properties.onQueryChange}
		/>
	);
}

type EffortProperties = { choice: ModelChoice };

/** How much the model that is taken reasons, on a slider, or that it gives no choice. */
function Effort(properties: EffortProperties) {
	const classes = () => agentPickerClasses();

	/** The level under the thumb while the person holds it. */
	const passed = signal<string>();
	const name = () =>
		properties.choice.efforts.find(({ value }) => value === passed())?.name ?? properties.choice.effort?.name;

	return (
		<View class={classes().effortPart()}>
			<View class={classes().effortTitle()}>
				<AgentMark agent={findAgent(properties.choice.agent)} />
				<Text class={classes().effortModel()}>{properties.choice.model?.name ?? t("modelPicker.none")}</Text>
				<Text class={classes().effortName()}>{name()}</Text>
			</View>
			<If
				when={properties.choice.efforts.length > 0}
				else={<Text class={classes().without()}>{t("modelPicker.withoutEffort")}</Text>}
			>
				<LevelSlider
					label={t("modelPicker.effort")}
					levels={properties.choice.efforts}
					value={properties.choice.effort?.value}
					onPass={(value) => passed.set(value)}
					onPick={properties.choice.pickEffort}
				/>
			</If>
		</View>
	);
}
