import type { ModeChoice, ModelChoice } from "../../../sessions/choices";
import type { ModelLine } from "../../../sessions/model-lines";

import { Icon } from "@jade/components/icon";
import { SegmentedList, SegmentedListItem } from "@jade/components/segmented-list";
import { chevronRightIcon, shieldIcon, terminalIcon, triangleAlertIcon } from "@jade/icons";
import { computed, Scroll, signal, Text, untracked, View } from "nsh";
import { createNavStack, NavStack, Radio, RadioGroup } from "nsh/base";
import { t } from "nsh/i18n";

import { findAgent, nameNeed } from "../../../sessions/agents";
import { FAVORITES, findLines, linesOf } from "../../../sessions/model-lines";
import { modelKey } from "../../../sessions/model-shelf";
import { isReady } from "../../../sessions/starting";
import { AgentMark } from "../../atoms/agent-mark";
import { LastingDialog } from "../../atoms/lasting-dialog";
import { ListBar } from "../../atoms/list-bar";
import { StarMark } from "../../atoms/star-mark";
import { SystemSlider } from "../../atoms/system-slider";
import { AgentNeed } from "../agent-need";
import { RefreshAgents } from "../refresh-agents";
import { SheetPage } from "../sheet-page";
import { agentSheetClasses } from "./classes";
import { LevelNames } from "./level-names";
import { ModelLineRow } from "./model-line";

/** With more models than this, the sheet has the search of the system, and starts as high as the screen. */
const MODELS_WITHOUT_SEARCH = 12;

/** What of the screen the sheet takes otherwise. Half of it has two models and a half over the foot. */
const HEIGHT = 0.62;

function hasSearch(choice: ModelChoice | undefined): boolean {
	return linesOf(choice?.agents ?? []).length > MODELS_WITHOUT_SEARCH;
}

type AgentSheetProperties = {
	model?: ModelChoice;
	mode?: ModeChoice;

	open: boolean;
	onClose: () => void;
};

/**
 * What a session runs with, on a phone: the models with their levels, and under them the slider and the permission mode, which
 * stay in reach of the thumb. The modes have a page of their own in the same sheet, with a sentence for each.
 */
export function AgentSheet(properties: AgentSheetProperties) {
	const classes = () => agentSheetClasses();

	return (
		<LastingDialog
			open={properties.open}
			animation="slide"
			presentation="pageSheet"
			detents={hasSearch(properties.model) ? ["large"] : [{ fraction: HEIGHT }, "large"]}
			accessibilityLabel={t("agentPicker.title")}
			class={classes().sheet()}
			onOpenChange={({ open }) => {
				if (!open) properties.onClose();
			}}
		>
			<Pages {...properties} />
		</LastingDialog>
	);
}

function Pages(properties: AgentSheetProperties) {
	const classes = () => agentSheetClasses();
	const stack = createNavStack<"model" | "mode">(["model"]);

	return (
		<NavStack state={stack} class={classes().sheet()}>
			{(page) => (
				<If
					when={page === "mode"}
					else={
						<SheetPage
							title={t("modelPicker.models")}
							closeLabel={t("choiceSheet.close")}
							onClose={properties.onClose}
							isWhole
						>
							<View class={classes().page()}>
								<If when={properties.model}>{(choice) => <Models choice={choice()} />}</If>
								<View class={classes().foot()}>
									<If when={properties.model}>{(choice) => <Effort choice={choice()} />}</If>
									<If when={properties.mode}>
										{(choice) => <ModeRow choice={choice()} onOpen={() => stack.push("mode")} />}
									</If>
								</View>
							</View>
						</SheetPage>
					}
				>
					<SheetPage title={t("modePicker.title")} closeLabel={t("choiceSheet.close")} onClose={properties.onClose}>
						<If when={properties.mode}>{(choice) => <Modes choice={choice()} onPick={() => stack.pop()} />}</If>
					</SheetPage>
				</If>
			)}
		</NavStack>
	);
}

type ModelsProperties = { choice: ModelChoice };

function Models(properties: ModelsProperties) {
	const classes = () => agentSheetClasses();
	const query = signal("");
	const tab = signal(
		untracked(() => properties.choice.agent ?? properties.choice.agents.at(0)?.identifier ?? FAVORITES),
	);
	const isSearching = computed(() => query().trim() !== "");
	const { shelf } = properties.choice;

	const isFavorite = ({ agent, model }: ModelLine) => shelf.isFavorite(agent.identifier, model.value);
	const all = computed(() => linesOf(properties.choice.agents));
	const lines = computed(() =>
		findLines(all(), { query: query(), tab: tab(), isFavorite }).filter(({ agent }) => isReady(agent)),
	);

	const needy = () =>
		isSearching() ? undefined : properties.choice.agents.find((agent) => agent.identifier === tab() && !isReady(agent));

	const isTaken = ({ key }: ModelLine) =>
		key === modelKey(properties.choice.agent ?? "", properties.choice.model?.value ?? "");

	const isPicking = ({ agent, model }: ModelLine) =>
		agent.identifier === properties.choice.agent && model.value === properties.choice.picking?.model.value;

	const levelOf = (line: ModelLine) => {
		const effort = isTaken(line) ? properties.choice.effort?.value : shelf.effortOf(line.agent.identifier, line.model);
		const index = (line.model.efforts ?? []).findIndex(({ value }) => value === effort);

		return index === -1 ? undefined : index;
	};

	const nameOf = (chosen: string) => {
		const agent = properties.choice.agents.find(({ identifier }) => identifier === chosen);

		if (!agent) return t("agentPicker.favorites");

		return isReady(agent) ? agent.name : `${agent.name} · ${nameNeed(agent)}`;
	};

	const drawTab = (chosen: string) => (
		<Radio
			testID={`agent-${chosen}`}
			checked={!isSearching() && tab() === chosen}
			accessibilityLabel={nameOf(chosen)}
			class={classes().tab()}
			onChange={() => {
				query.set("");
				tab.set(chosen);
			}}
		>
			<If when={chosen !== FAVORITES} else={<StarMark isFilled />}>
				<If when={findAgent(chosen) !== "unknown"} else={<Icon glyph={terminalIcon} size={18} />}>
					<AgentMark agent={findAgent(chosen)} size={18} />
				</If>
			</If>
		</Radio>
	);

	return (
		<>
			<View class={classes().tabs()}>
				<RadioGroup axis="horizontal" accessibilityLabel={t("agentPicker.agents")} class="flex-row gap-1">
					{drawTab(FAVORITES)}
					<Each of={properties.choice.agents} key={(agent) => agent.identifier}>
						{(agent) => drawTab(agent().identifier)}
					</Each>
				</RadioGroup>
				<Text class={classes().tabName()}>{isSearching() ? t("agentPicker.everyAgent") : nameOf(tab())}</Text>
			</View>
			<If when={hasSearch(properties.choice)}>
				<ListBar search={query()} placeholder={t("agentPicker.search")} onSearch={(text) => query.set(text)} />
			</If>
			<Scroll class={classes().list()} contentClass={classes().listInside()}>
				<View role="radiogroup" accessibilityLabel={t("modelPicker.models")} class={classes().lines()}>
					<Each of={lines()} key={(line) => line.key}>
						{(line) => (
							<ModelLineRow
								line={line()}
								hasMark={isSearching() || tab() === FAVORITES}
								isTaken={isTaken(line())}
								isFavorite={isFavorite(line())}
								level={levelOf(line())}
								isChanging={isPicking(line())}
								onTake={(level) =>
									properties.choice.pickModel(line().agent, line().model, line().model.efforts?.[level ?? -1]?.value)
								}
								onFavorite={() => shelf.toggleFavorite(line().agent.identifier, line().model.value)}
							/>
						)}
					</Each>
				</View>
				<If when={needy()}>
					{(agent) => (
						<>
							<AgentNeed agent={agent()} class={classes().need()} />
							<If when={properties.choice.refresh}>
								{(refresh) => <RefreshAgents refresh={refresh()} class={classes().refresh()} />}
							</If>
						</>
					)}
				</If>
				<If when={lines().length === 0 && !needy()}>
					<Text class={classes().empty()}>
						{isSearching() ? t("agentPicker.notFound", { search: query().trim() }) : t("agentPicker.noFavoritesTouch")}
					</Text>
				</If>
			</Scroll>
		</>
	);
}

type EffortProperties = { choice: ModelChoice };

function Effort(properties: EffortProperties) {
	const classes = () => agentSheetClasses();
	const passed = signal<string>();
	const shown = () => passed() ?? properties.choice.effort?.value;

	return (
		<>
			<View class={classes().footTitle()}>
				<AgentMark agent={findAgent(properties.choice.agent)} />
				<Text class={classes().footModel()}>{properties.choice.model?.name ?? t("modelPicker.none")}</Text>
				<Text class={classes().footLevel()}>
					{properties.choice.efforts.find(({ value }) => value === shown())?.name}
				</Text>
			</View>
			<If
				when={properties.choice.efforts.length > 0}
				else={<Text class={classes().without()}>{t("modelPicker.withoutEffort")}</Text>}
			>
				<SystemSlider
					label={t("modelPicker.effort")}
					levels={properties.choice.efforts}
					value={properties.choice.effort?.value}
					onPass={(value) => passed.set(value)}
					onPick={properties.choice.pickEffort}
				/>
				<LevelNames levels={properties.choice.efforts} shown={shown()} />
			</If>
		</>
	);
}

type ModeRowProperties = { choice: ModeChoice; onOpen: () => void };

/** The mode that is on with its sentence, which opens the others. */
function ModeRow(properties: ModeRowProperties) {
	const isUnrestricted = () => properties.choice.mode?.unrestricted === true;
	const classes = () => agentSheetClasses({ unrestricted: isUnrestricted() });
	const name = () => properties.choice.mode?.name ?? t("modePicker.none");

	return (
		<View
			testID="modes"
			role="button"
			accessibilityLabel={
				isUnrestricted() ? t("modePicker.unrestrictedLabel", { mode: name() }) : t("modePicker.label", { mode: name() })
			}
			class={classes().mode()}
			onPress={properties.onOpen}
		>
			<Icon glyph={isUnrestricted() ? triangleAlertIcon : shieldIcon} size={18} class={classes().modeIcon()} />
			<View class={classes().modeTexts()}>
				<Text class={classes().modeName()}>{name()}</Text>
				<Text class={classes().modeSentence()}>
					{isUnrestricted() ? t("modePicker.unrestricted") : properties.choice.mode?.description}
				</Text>
			</View>
			<Icon glyph={chevronRightIcon} size={18} class={classes().chevron()} />
		</View>
	);
}

type ModesProperties = { choice: ModeChoice; onPick: () => void };

function Modes(properties: ModesProperties) {
	const classes = () => agentSheetClasses();

	return (
		<SegmentedList singleChoice label={t("modePicker.title")}>
			<Each of={properties.choice.modes} key={(mode) => mode.value}>
				{(mode) => (
					<SegmentedListItem
						title={mode().name}
						detail={mode().description}
						checked={mode().value === properties.choice.mode?.value}
						onChange={() => {
							properties.choice.pick(mode().value);
							properties.onPick();
						}}
					>
						{mode().unrestricted && (
							<View class={classes().warning()}>
								<Icon glyph={triangleAlertIcon} size={14} class={classes().warningIcon()} />
								<Text class={classes().warningText()}>{t("modePicker.unrestricted")}</Text>
							</View>
						)}
					</SegmentedListItem>
				)}
			</Each>
		</SegmentedList>
	);
}
