import type { ModeChoice, ModelChoice } from "../../../sessions/choices";
import type { ModelLine } from "../../../sessions/model-lines";
import type { CommandItem, CommandRef } from "nsh/base";

import { Icon } from "@jade/components/icon";
import { searchIcon, shieldIcon, triangleAlertIcon } from "@jade/icons";
import { announce, cleanup, computed, effect, inputModality, keymap, signal, Text, untracked, View } from "nsh";
import { Command, Popover } from "nsh/base";
import { t } from "nsh/i18n";

import { findAgent } from "../../../sessions/agents";
import { FAVORITES, findLines, groupLines, linesOf, openAtFirst } from "../../../sessions/model-lines";
import { modelKey } from "../../../sessions/model-shelf";
import { isReady } from "../../../sessions/starting";
import { AgentMark } from "../../atoms/agent-mark";
import { createPickerRoom, PICKER_MARGIN } from "../../picker-room";
import { looksSame } from "../../same-look";
import { AgentNeed } from "../agent-need";
import { LevelSlider } from "../level-slider";
import { PickerButton } from "../picker-button";
import { RefreshAgents } from "../refresh-agents";
import { AgentTabs } from "./agent-tabs";
import { agentPickerClasses } from "./classes";
import { describeChoices } from "./describe";
import { GroupHeading } from "./group-heading";
import { ModePart, WithoutModes } from "./mode-part";
import { ModelRow } from "./model-row";
import { tabsCase, tabsVariant } from "./tabs-variant";

/** A line of the list and its padding, in points. */
const LINE = 28;
const LIST_PADDING = 4;

/** The most lines that show at once. The last one is cut in its middle, so that the person sees that more follow. */
const MOST_LINES = 9.5;
const LEAST_LINES = 3;

/** What begins the names of the headings and of the favorites in a list with every agent. */
const HEADING = "heading/";
const STARRED = "starred/";

/** The search, the slider and the permission mode around the list, and what an agent needs, in points. */
const AROUND_LIST = 170;
const NEED = 86;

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
	const isOpen = signal(tabsCase.isOpen === true);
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

	return (
		<Popover
			open={isOpen()}
			closeOnPressOutside={!tabsCase.isOpen}
			placement={properties.placement}
			align="end"
			offset={6}
			margin={PICKER_MARGIN}
			class={classes().place()}
			popupClass={classes().popup()}
			popupStyle={{ maxHeight: room() }}
			popupEndingClass={classes().popupEnding()}
			onOpenChange={({ open }) => isOpen.set(open)}
			onPosition={place}
			trigger={
				<PickerButton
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
						<Models choice={choice()} room={room()} onClose={() => isOpen.set(false)} />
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
	room: number | undefined;
	onClose: () => void;
};

/** The search, the agents and their models. The keyboard stays in the search, and the arrows go through the lines. */
function Models(properties: ModelsProperties) {
	let list: CommandRef | undefined;

	const classes = () => agentPickerClasses();
	const query = signal(tabsCase.query ?? "");
	const isSearching = computed(() => query().trim() !== "");
	const tab = signal(
		untracked(() => tabsCase.tab ?? properties.choice.agent ?? properties.choice.agents.at(0)?.identifier ?? FAVORITES),
	);

	/** The line that Return takes, and the level that the person went to in one. */
	const marked = signal<string>();
	const went = signal<{ key: string; level: number; during: string }>();
	const starred = signal<string>();

	const hasKeyboard = signal(false);

	const isFavorite = ({ agent, model }: ModelLine) => properties.choice.shelf.isFavorite(agent.identifier, model.value);
	const all = computed(() => linesOf(properties.choice.agents));
	const lines = computed(() => findLines(all(), { query: query(), tab: tab(), isFavorite }));
	const agent = computed(() => properties.choice.agents.find(({ identifier }) => identifier === tab()));

	/** What the agent that shows needs before it can start. */
	const needy = () => {
		const shown = isInList() && !opened().has(tab()) ? undefined : agent();

		return !isSearching() && shown && !isReady(shown) ? shown : undefined;
	};

	const isInList = () => tabsVariant() === "list";
	const opened = signal(openAtFirst(properties.choice.agents, untracked(tab), MOST_LINES));
	const groups = computed(() => groupLines(properties.choice.agents, isFavorite, opened()));
	const hasHeadings = () => isInList() && !isSearching() && properties.choice.agents.length > 1;

	const toggleGroup = (chosen: string, isOpened: boolean) => {
		tab.set(chosen);
		opened.update((current) => {
			const others = [...current].filter((other) => other !== chosen);

			return new Set(isOpened ? [...others, chosen] : others);
		});
	};

	const takenKey = () => modelKey(properties.choice.agent ?? "", properties.choice.model?.value ?? "");
	const running = () => `${takenKey()}/${properties.choice.effort?.value}`;

	/** Where the person went in a line. It is over once the session runs with something else, such as after a press there. */
	const pointed = () => (went()?.during === running() ? went() : undefined);
	const point = (key: string, level: number | undefined) =>
		went.set(level === undefined ? undefined : { key, level, during: running() });

	/** Whether the agent takes its time for this model, or for another effort of it. */
	const isPicking = (key: string) =>
		properties.choice.picking !== undefined &&
		key === modelKey(properties.choice.agent ?? "", properties.choice.picking.model.value);

	const find = (key: string | undefined) => all().find((line) => line.key === key?.replace(STARRED, ""));

	const effortOf = ({ key, agent: owner, model }: ModelLine) =>
		key === takenKey() ? properties.choice.effort?.value : properties.choice.shelf.effortOf(owner.identifier, model);

	/** The level that a press on the line takes, from 0. */
	const levelOf = (line: ModelLine) => {
		const way = pointed();

		if (way?.key === line.key) return way.level;

		const index = (line.model.efforts ?? []).findIndex(({ value }) => value === effortOf(line));

		return index === -1 ? undefined : index;
	};

	const levelTaken = () =>
		properties.choice.efforts.findIndex(({ value }) => value === properties.choice.effort?.value);

	// An agent that writes tells the models again with each piece, and a line that is made anew takes no press.
	const items = computed(
		(): CommandItem[] => {
			if (hasHeadings())
				return groups().flatMap(({ tab: heading, agent: owner, count, lines: held }) => [
					{ id: HEADING + heading, label: `${owner?.name ?? t("agentPicker.favorites")}, ${count}` },
					...held.map(({ key, agent: each, model }) => ({
						// A favorite is in two groups, and each line needs a name of its own.
						id: heading === FAVORITES ? STARRED + key : key,
						label: model.name,
						checked: key === takenKey(),
						disabled: !isReady(each),
					})),
				]);

			const shown = isInList() && !isSearching() ? all() : lines();

			return shown.map(({ key, agent: owner, model }) => ({
				id: key,
				label: model.name,
				checked: key === takenKey(),
				disabled: !isReady(owner),
				group: isSearching() ? owner.name : undefined,
			}));
		},
		{ equals: looksSame },
	);

	/** The list is as high for every agent, so that their marks stay under the pointer. What an agent needs takes its room. */
	const height = () => {
		if (isInList()) {
			const whole = groups().reduce((sum, { count, isOpen }) => sum + (isOpen ? count : 0) + 1, 0);
			const rows = hasHeadings() || isSearching() ? whole : all().length;

			// Where not every row fits, the last one is cut in its middle, so that the person sees that more follow.
			const most = Math.min(
				MOST_LINES + 1,
				((properties.room ?? Infinity) - AROUND_LIST - (needy() ? NEED : 0)) / LINE,
			);

			return (rows <= most ? Math.max(LEAST_LINES, rows) : Math.floor(most - 0.5) + 0.5) * LINE + 2 * LIST_PADDING;
		}

		if (needy()) return lines().length * LINE + LIST_PADDING;

		const counts = properties.choice.agents.map(({ models = [] }) => models.length);

		return Math.max(LEAST_LINES, Math.min(MOST_LINES, Math.max(0, ...counts))) * LINE + LIST_PADDING;
	};

	const take = (chosen: string) => {
		if (chosen.startsWith(HEADING)) {
			const heading = chosen.slice(HEADING.length);

			return toggleGroup(heading, !opened().has(heading));
		}

		const key = chosen.replace(STARRED, "");

		const line = find(key);

		if (!line) return;

		// The list takes a press before a button in a line could, and says only which line it was.
		if (starred() === key && inputModality() === "pointer")
			return properties.choice.shelf.toggleFavorite(line.agent.identifier, line.model.value);

		const effort = line.model.efforts?.[levelOf(line) ?? -1]?.value;

		if (key !== takenKey() || effort !== properties.choice.effort?.value)
			properties.choice.pickModel(line.agent, line.model, effort);
	};

	const changeLevel = (step: number) => {
		const heading = marked();

		if (heading?.startsWith(HEADING)) return toggleGroup(heading.slice(HEADING.length), step > 0);

		const line = find(marked());
		const levels = line?.model.efforts ?? [];

		if (!line || levels.length === 0) return;

		const level = Math.max(0, Math.min(levels.length - 1, (levelOf(line) ?? 0) + step));
		point(line.key, level);
		announce(levels[level]?.name ?? "");
	};

	const toggleMarked = () => {
		const line = find(marked());

		if (line) properties.choice.shelf.toggleFavorite(line.agent.identifier, line.model.value);
	};

	effect(() => {
		if (!hasKeyboard()) return;

		cleanup(keymap.bind("mod+d", toggleMarked, { when: "always" }));

		// Also with a text in the search. Option and Command with an arrow still move the caret in it.
		cleanup(keymap.bind("left", () => changeLevel(-1), { when: "always" }));
		cleanup(keymap.bind("right", () => changeLevel(1), { when: "always" }));
	});

	return (
		<View class={classes().models()} onFocusIn={() => hasKeyboard.set(true)} onFocusOut={() => hasKeyboard.set(false)}>
			<Command
				ref={(element) => {
					list = element;
					queueMicrotask(() => list?.highlight(isInList() && tabsCase.tab ? HEADING + tabsCase.tab : takenKey()));
				}}
				items={items()}
				query={query()}
				// The search of NSH wants the words together, in their order and with their accents.
				filterable={false}
				separator={false}
				autoFocus
				placeholder={t("agentPicker.search")}
				searchAccessibilityLabel={t("agentPicker.search")}
				accessibilityLabel={t("modelPicker.models")}
				class="min-h-0 shrink"
				searchBarClass={classes().searchBar()}
				searchClass={classes().search()}
				listClass={isInList() ? classes().listAlone() : classes().list()}
				listStyle={{ height: height() }}
				groupClass={classes().group()}
				itemClass={classes().line()}
				searchPrefix={<Icon glyph={searchIcon} size={14} class={classes().searchIcon()} />}
				empty={
					<Text class={classes().empty()}>
						{isSearching() ? t("agentPicker.notFound", { search: query().trim() }) : t("agentPicker.noFavorites")}
					</Text>
				}
				renderItem={({ id }) => {
					const line = () => find(id);
					const heading = () => groups().find(({ tab: each }) => HEADING + each === id);

					return (
						<If when={line()} else={<If when={heading()}>{(shown) => <GroupHeading heading={shown()} />}</If>}>
							{(shown) => (
								<ModelRow
									line={shown()}
									hasMark={!isSearching() && (isInList() ? id.startsWith(STARRED) : tab() === FAVORITES)}
									hasTakenLevel={shown().key === takenKey() && levelOf(shown()) === levelTaken()}
									isFavorite={isFavorite(shown())}
									level={levelOf(shown())}
									isPointed={pointed()?.key === shown().key}
									isChanging={isPicking(shown().key)}
									onPoint={(level) => point(shown().key, level)}
									onStar={(isOver) => starred.set(isOver ? shown().key : undefined)}
								/>
							)}
						</If>
					);
				}}
				onHighlightChange={({ highlighted }) => {
					marked.set(highlighted ?? undefined);

					if (went()?.key !== highlighted?.replace(STARRED, "")) went.set(undefined);
				}}
				onQueryChange={(change) => query.set(change.query)}
				onCancel={properties.onClose}
				onSelect={({ id }) => take(id)}
			/>
			<AgentTabs
				agents={properties.choice.agents}
				tab={isSearching() ? undefined : tab()}
				onChange={(chosen) => {
					query.set("");
					tab.set(chosen);
				}}
			/>
			<If when={needy()}>
				{(shown) => (
					<>
						<AgentNeed agent={shown()} class={classes().need()} />
						<If when={properties.choice.refresh}>
							{(refresh) => <RefreshAgents refresh={refresh()} class={classes().refresh()} />}
						</If>
					</>
				)}
			</If>
		</View>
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
