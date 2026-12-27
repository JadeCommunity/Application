import type { ModeChoice, ModelChoice } from "../../../sessions/choices";
import type { ModelGroup } from "../../../sessions/model-lines";
import type { ModelGroups } from "../agent-picker/model-groups";
import type { SheetDetent } from "nsh";

import { Icon } from "@jade/components/icon";
import { SegmentedList, SegmentedListItem } from "@jade/components/segmented-list";
import { chevronRightIcon, shieldIcon, triangleAlertIcon } from "@jade/icons";
import { Scroll, signal, Text, View, windowSize } from "nsh";
import { createNavStack, NavStack } from "nsh/base";
import { t } from "nsh/i18n";

import { findAgent } from "../../../sessions/agents";
import { FAVORITES, linesOf } from "../../../sessions/model-lines";
import { isReady } from "../../../sessions/starting";
import { AgentMark } from "../../atoms/agent-mark";
import { LastingDialog } from "../../atoms/lasting-dialog";
import { ListBar } from "../../atoms/list-bar";
import { SystemSlider } from "../../atoms/system-slider";
import { isTextLarge } from "../../text-size";
import { AgentNeed } from "../agent-need";
import { GroupHeading } from "../agent-picker/group-heading";
import { createListScroll } from "../agent-picker/list-scroll";
import { createModelGroups, firstGroups, hasHeadings } from "../agent-picker/model-groups";
import { RefreshAgents } from "../refresh-agents";
import { SheetPage } from "../sheet-page";
import { agentSheetClasses } from "./classes";
import { LevelNames } from "./level-names";
import { ModelLineRow } from "./model-line";

/** With more models than this, the sheet has the search of the system, and starts as high as the screen. */
const MODELS_WITHOUT_SEARCH = 10;

/** What stands around the list in the sheet, a heading and a line of it, in points. */
const AROUND_LIST = 306;
const HEADING = 44;
const LINE = 51;

/** The most of the screen that a sheet takes before it takes all of it. */
const MOST_OF_SCREEN = 0.85;

function hasSearch(choice: ModelChoice | undefined): boolean {
	return linesOf(choice?.agents ?? []).length > MODELS_WITHOUT_SEARCH;
}

/** The sheet starts as high as every heading needs, so that the person sees each agent. With a large text it takes the screen. */
function detentsOf(choice: ModelChoice | undefined): SheetDetent[] {
	const groups = choice ? firstGroups(choice) : [];
	const lines = groups.reduce((sum, group) => sum + group.lines.length, 0);
	const height = AROUND_LIST + (hasHeadings(groups) ? groups.length * HEADING : 0) + lines * LINE;

	if (hasSearch(choice) || isTextLarge() || height > MOST_OF_SCREEN * windowSize().height) return ["large"];

	return [{ height }, "large"];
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
			detents={detentsOf(properties.model)}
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
								<If when={properties.model}>
									{(choice) => {
										const groups = createModelGroups(choice);

										return (
											<>
												<Models choice={choice()} groups={groups} />
												{/* What a search finds needs the room that the keyboard leaves. */}
												<If when={!groups.isSearching()}>
													<Foot {...properties} onOpenModes={() => stack.push("mode")} />
												</If>
											</>
										);
									}}
								</If>
								<If when={!properties.model}>
									<Foot {...properties} onOpenModes={() => stack.push("mode")} />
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

type FootProperties = Pick<AgentSheetProperties, "model" | "mode"> & { onOpenModes: () => void };

/** The slider and the permission mode under the list. */
function Foot(properties: FootProperties) {
	return (
		<View class={agentSheetClasses().foot()}>
			<If when={properties.model}>{(choice) => <Effort choice={choice()} />}</If>
			<If when={properties.mode}>{(choice) => <ModeRow choice={choice()} onOpen={properties.onOpenModes} />}</If>
		</View>
	);
}

type ModelsProperties = {
	choice: ModelChoice;
	groups: ModelGroups;
};

/** The models under the names of their agents, in one list that scrolls under the heading of the group in sight. */
function Models(properties: ModelsProperties) {
	const classes = () => agentSheetClasses();
	const model = properties.groups;
	const height = signal(0);
	const scroll = createListScroll(height);
	const hasNothing = ({ identifier, isOpen, count }: ModelGroup) => isOpen && count === 0 && identifier === FAVORITES;

	/** The agent of a group when it cannot start, which says what it needs under its models. */
	const needOf = ({ agent, isOpen }: ModelGroup) =>
		agent && isOpen && !isReady(agent) && !model.isSearching() ? agent : undefined;

	return (
		<>
			<If when={hasSearch(properties.choice)}>
				<ListBar
					search={model.query()}
					placeholder={t("agentPicker.search")}
					onSearch={(text) => {
						model.query.set(text);
						scroll.scrollTo(0);
					}}
				/>
			</If>
			<Scroll
				ref={scroll.keep}
				class={classes().list()}
				contentClass={classes().listInside()}
				onLayout={({ bounds }) => height.set(bounds.size.height)}
				onScroll={scroll.follow}
			>
				<Each of={model.groups()} key={(group) => group.identifier}>
					{(group) => (
						<View
							onLayout={({ bounds }) => scroll.place(group(), { top: bounds.origin.y, height: bounds.size.height })}
						>
							<If when={model.hasHeadings()}>
								<GroupHeading
									group={group()}
									isFixed={model.isSearching()}
									onFold={(isFolded) => {
										scroll.expect(isFolded ? undefined : group().identifier);
										model.fold(group().identifier, isFolded);
									}}
								/>
							</If>
							<View role="radiogroup" accessibilityLabel={group().agent?.name} class={classes().lines()}>
								<Each of={group().lines.filter(({ agent }) => isReady(agent))} key={(line) => line.key}>
									{(line) => (
										<ModelLineRow
											line={line()}
											hasMark={group().identifier === FAVORITES}
											isTaken={model.isTaken(line())}
											isFavorite={model.isFavorite(line())}
											level={model.levelOf(line())}
											isChanging={model.isPicking(line())}
											onTake={(level) => model.take(line(), level)}
											onFavorite={() => model.toggleFavorite(line())}
										/>
									)}
								</Each>
							</View>
							<If when={needOf(group())}>
								{(agent) => (
									<>
										<AgentNeed agent={agent()} class={classes().need()} />
										<If when={properties.choice.refresh}>
											{(refresh) => <RefreshAgents refresh={refresh()} class={classes().refresh()} />}
										</If>
									</>
								)}
							</If>
							<If when={hasNothing(group())}>
								<Text class={classes().empty()}>{t("agentPicker.noFavoritesTouch")}</Text>
							</If>
						</View>
					)}
				</Each>
				<If when={model.groups().length === 0}>
					<Text class={classes().empty()}>{t("agentPicker.notFound", { search: model.query().trim() })}</Text>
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
