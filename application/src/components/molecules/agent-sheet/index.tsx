import type { ModeChoice, ModelChoice } from "../../../sessions/choices";
import type { ModelLine } from "../../../sessions/model-lines";

import { Icon } from "@jade/components/icon";
import { SegmentedList, SegmentedListItem } from "@jade/components/segmented-list";
import { chevronRightIcon, shieldIcon, triangleAlertIcon } from "@jade/icons";
import { computed, Scroll, signal, Text, untracked, View } from "nsh";
import { createNavStack, NavStack } from "nsh/base";
import { t } from "nsh/i18n";

import { findAgent } from "../../../sessions/agents";
import { FAVORITES, findLines, groupLines, linesOf, openAtFirst } from "../../../sessions/model-lines";
import { modelKey } from "../../../sessions/model-shelf";
import { isReady } from "../../../sessions/starting";
import { AgentMark } from "../../atoms/agent-mark";
import { LastingDialog } from "../../atoms/lasting-dialog";
import { ListBar } from "../../atoms/list-bar";
import { SystemSlider } from "../../atoms/system-slider";
import { AgentNeed } from "../agent-need";
import { tabsCase, tabsVariant } from "../agent-picker/tabs-variant";
import { RefreshAgents } from "../refresh-agents";
import { SheetPage } from "../sheet-page";
import { SheetTabs } from "./agent-tabs";
import { agentSheetClasses } from "./classes";
import { SheetHeading } from "./group-heading";
import { LevelNames } from "./level-names";
import { ModelLineRow } from "./model-line";

/** With more models than this, the sheet has the search of the system, and starts as high as the screen. */
const MODELS_WITHOUT_SEARCH = 12;

/** With at most as many lines, every group of the drawing with headings is open at first. */
const OPEN_LINES = 8;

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
	const search = signal("");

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
								<If when={properties.model}>
									{(choice) => <Models choice={choice()} search={search()} onSearch={(text) => search.set(text)} />}
								</If>
								{/* What a search finds needs the room that the keyboard leaves. */}
								<If when={search().trim() === ""}>
									<View class={classes().foot()}>
										<If when={properties.model}>{(choice) => <Effort choice={choice()} />}</If>
										<If when={properties.mode}>
											{(choice) => <ModeRow choice={choice()} onOpen={() => stack.push("mode")} />}
										</If>
									</View>
								</If>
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

type ModelsProperties = {
	choice: ModelChoice;
	search: string;
	onSearch: (text: string) => void;
};

function Models(properties: ModelsProperties) {
	const classes = () => agentSheetClasses();
	const query = () => properties.search;
	const tab = signal(
		untracked(() => tabsCase.tab ?? properties.choice.agent ?? properties.choice.agents.at(0)?.identifier ?? FAVORITES),
	);
	const isSearching = computed(() => query().trim() !== "");
	const { shelf } = properties.choice;

	const isFavorite = ({ agent, model }: ModelLine) => shelf.isFavorite(agent.identifier, model.value);
	const all = computed(() => linesOf(properties.choice.agents));
	const lines = computed(() =>
		findLines(all(), { query: query(), tab: tab(), isFavorite }).filter(({ agent }) => isReady(agent)),
	);

	const needy = () =>
		isSearching() || (isGrouped() && !opened().has(tab()))
			? undefined
			: properties.choice.agents.find((agent) => agent.identifier === tab() && !isReady(agent));

	const opened = signal(openAtFirst(properties.choice.agents, untracked(tab), OPEN_LINES));
	const groups = computed(() => groupLines(properties.choice.agents, isFavorite, opened()));
	const isGrouped = () => tabsVariant() === "list" && !isSearching() && properties.choice.agents.length > 1;

	const toggleGroup = (chosen: string) => {
		tab.set(chosen);
		opened.update((current) => {
			const others = [...current].filter((other) => other !== chosen);

			return new Set(current.has(chosen) ? others : [...others, chosen]);
		});
	};

	const isTaken = ({ key }: ModelLine) =>
		key === modelKey(properties.choice.agent ?? "", properties.choice.model?.value ?? "");

	const isPicking = ({ agent, model }: ModelLine) =>
		agent.identifier === properties.choice.agent && model.value === properties.choice.picking?.model.value;

	const levelOf = (line: ModelLine) => {
		const effort = isTaken(line) ? properties.choice.effort?.value : shelf.effortOf(line.agent.identifier, line.model);
		const index = (line.model.efforts ?? []).findIndex(({ value }) => value === effort);

		return index === -1 ? undefined : index;
	};

	return (
		<>
			<If when={tabsVariant() !== "list"}>
				<SheetTabs
					agents={properties.choice.agents}
					tab={isSearching() ? undefined : tab()}
					onChange={(chosen) => {
						properties.onSearch("");
						tab.set(chosen);
					}}
				/>
			</If>
			<If when={hasSearch(properties.choice)}>
				<ListBar search={query()} placeholder={t("agentPicker.search")} onSearch={properties.onSearch} />
			</If>
			<Scroll class={classes().list()} contentClass={classes().listInside()}>
				<If
					when={isGrouped()}
					else={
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
											properties.choice.pickModel(
												line().agent,
												line().model,
												line().model.efforts?.[level ?? -1]?.value,
											)
										}
										onFavorite={() => shelf.toggleFavorite(line().agent.identifier, line().model.value)}
									/>
								)}
							</Each>
						</View>
					}
				>
					<View class={classes().groups()}>
						<Each of={groups()} key={(group) => group.tab}>
							{(group) => (
								<View>
									<SheetHeading heading={group()} onPress={() => toggleGroup(group().tab)} />
									<View role="radiogroup" accessibilityLabel={group().agent?.name} class={classes().lines()}>
										<Each of={group().lines} key={(line) => line.key}>
											{(line) => (
												<ModelLineRow
													line={line()}
													hasMark={group().tab === FAVORITES}
													isTaken={isTaken(line())}
													isFavorite={isFavorite(line())}
													level={levelOf(line())}
													isChanging={isPicking(line())}
													onTake={(level) =>
														properties.choice.pickModel(
															line().agent,
															line().model,
															line().model.efforts?.[level ?? -1]?.value,
														)
													}
													onFavorite={() => shelf.toggleFavorite(line().agent.identifier, line().model.value)}
												/>
											)}
										</Each>
									</View>
								</View>
							)}
						</Each>
					</View>
				</If>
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
				<If when={lines().length === 0 && !needy() && !isGrouped()}>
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
