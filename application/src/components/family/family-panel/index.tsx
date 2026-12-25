import type { Family } from "../../../sessions/family";
import type { Session } from "../../../sessions/session";
import type { SessionView, SessionViewProperties } from "../../../views/registry";
import type { Stops } from "../../stops";
import type { ViewRef } from "nsh";

import { Button } from "@jade/components/button";
import { IconButton } from "@jade/components/icon-button";
import { SingleLine } from "@jade/components/single-line";
import { Tooltip } from "@jade/components/tooltip";
import { chevronLeftIcon, layersIcon, maximize2Icon } from "@jade/icons";
import { computed, inputModality, Scroll, signal, Text, View } from "nsh";
import { Button as BaseButton } from "nsh/base";
import { t } from "nsh/i18n";

import { costOf, familyOf, shownOf, sizeOf } from "../../../sessions/family";
import { formatAge, formatCost, formatCount } from "../../../sessions/format";
import { OpeningArrow } from "../../atoms/opening-arrow";
import { createStops } from "../../stops";
import { FamilyToolsContext } from "../context";
import { StateMark } from "../state-mark";
import { StopStarted } from "../stop-button";
import { describeStarted, standingOfStarted } from "../texts";
import { familyPanelClasses } from "./classes";
import { InlineRequest } from "./request";

const FINISHED = "finished";
const GROUPS = ["waiting", "working", "stopped"] as const;

const dollars = (amount: number) => formatCost({ amount, currency: "USD" });

/** The view of the panel with the sessions that the open one started. */
export const familyView: SessionView = {
	identifier: "family",
	icon: layersIcon,
	title: () => t("family.title"),
	content: FamilyPanel,
};

/** The sessions that a session started, beside its conversation, or one of them whole in their place. */
function FamilyPanel(properties: SessionViewProperties) {
	const familyTools = FamilyToolsContext();
	const classes = () => familyPanelClasses();
	const parent = properties.session.identifier;
	const family = computed(() => familyOf(familyTools.families(), parent));

	/** The one that shows whole. It can be gone meanwhile. */
	const beside = computed(() => familyTools.find(familyTools.beside(parent)));

	/** The row that gets the keyboard back when the list comes back. */
	let left: string | undefined;

	return (
		<View testID="familyPanel" class={classes().base()}>
			<If when={sizeOf(family()) > 0} else={<Text class={classes().none()}>{t("family.panel.none")}</Text>}>
				<If
					when={beside()}
					else={
						<FamilyList
							parent={properties.session}
							family={family()}
							focused={left}
							onOpen={(session) => familyTools.showBeside(parent, session)}
						/>
					}
				>
					{(session) => (
						<Beside
							session={session()}
							onBack={() => {
								left = inputModality() === "keyboard" ? session().identifier : undefined;
								familyTools.showBeside(parent, undefined);
							}}
						/>
					)}
				</If>
			</If>
		</View>
	);
}

type BesideProperties = {
	session: Session;
	onBack: () => void;
};

/** One of the sessions with its conversation, beside that of the one that started it. */
function Beside(properties: BesideProperties) {
	const familyTools = FamilyToolsContext();
	const classes = () => familyPanelClasses();
	const isCut = signal(false);

	return (
		<>
			<View class={classes().besideHeader()}>
				<IconButton icon={chevronLeftIcon} label={t("family.panel.back")} onPress={properties.onBack} />
				<View
					class={classes().texts()}
					tooltip={<Tooltip label={properties.session.title} disabled={!isCut()} class={classes().whole()} />}
				>
					<SingleLine
						text={properties.session.title}
						class={classes().besideTitle()}
						onCutChange={(cut) => isCut.set(cut)}
					/>
				</View>
				<IconButton
					icon={maximize2Icon}
					label={t("family.panel.expand")}
					tooltipAlign="end"
					onPress={() => familyTools.open(properties.session.identifier)}
				/>
			</View>
			<Each of={[properties.session]} key={({ identifier }) => identifier}>
				{(session) => <View class={classes().beside()}>{familyTools.draw(session())}</View>}
			</Each>
		</>
	);
}

type FamilyListProperties = {
	parent: Session;
	family: Family;

	/** The row that takes the keyboard as the list shows. */
	focused?: string;

	onOpen: (session: string) => void;
};

function FamilyList(properties: FamilyListProperties) {
	const { identifier: parent } = properties.parent;
	const familyTools = FamilyToolsContext();
	const classes = () => familyPanelClasses();
	const showsFinished = () => familyTools.isFinishedOpen(parent);

	/** The one whose request is open. The others name theirs in a line. */
	const picked = signal<string>();
	const asking = computed(() => {
		const { waiting } = properties.family;

		return (waiting.find(({ identifier }) => identifier === picked()) ?? waiting.at(0))?.identifier;
	});

	const stops = createStops({
		order: () => [
			...shownOf(properties.family).map(({ identifier }) => identifier),
			...(properties.family.finished.length > 0 ? [FINISHED] : []),
			...(showsFinished() ? properties.family.finished.map(({ identifier }) => identifier) : []),
		],
		buttons: ["button"],
		start: () => undefined,
		follow: () => undefined,
		onReach: (stop) => stops.element(stop)?.reveal({ vertical: "nearest", animated: false }),
		onSide: (stop, direction) => {
			if (stop === FINISHED) familyTools.setFinishedOpen(parent, direction === "right");
		},
	});

	const { focused } = properties;

	if (focused !== undefined) queueMicrotask(() => stops.focus(focused));

	const itemOf = (session: () => Session) => (
		<PanelItem
			session={session()}
			stops={stops}
			isAsking={session().identifier === asking()}
			onAnswer={() => picked.set(session().identifier)}
			onOpen={() => properties.onOpen(session().identifier)}
		/>
	);

	return (
		<>
			<Scroll class={classes().list()} fadingEdgeLength={12} contentClass={classes().listContent()}>
				<Each of={GROUPS.filter((name) => properties.family[name].length > 0)} key={(name) => name}>
					{(name) => (
						<View class={classes().group()}>
							<Text role="header" accessibilityLevel={2} class={classes().heading()}>
								{t(`family.groups.${name()}`)}
							</Text>
							<View class={classes().items()}>
								<Each of={properties.family[name()]} key={({ identifier }) => identifier}>
									{itemOf}
								</Each>
							</View>
						</View>
					)}
				</Each>
				<If when={properties.family.finished.length > 0}>
					<View class={classes().group()}>
						<BaseButton
							ref={(element) => stops.keep(FINISHED, element)}
							testID="finishedHeading"
							focusable={stops.isCurrent(FINISHED)}
							expanded={showsFinished()}
							class={classes().finished()}
							onFocusIn={stops.enter}
							onFocusOut={() => void stops.leave()}
							onPress={() => familyTools.setFinishedOpen(parent, !showsFinished())}
						>
							<Text class={classes().finishedLabel()}>{t("family.groups.finished")}</Text>
							<Text class={classes().finishedCount()}>{formatCount(properties.family.finished.length)}</Text>
							<OpeningArrow isOpen={showsFinished()} />
						</BaseButton>
						<If when={showsFinished()}>
							<View class={classes().items()}>
								<Each of={properties.family.finished} key={({ identifier }) => identifier}>
									{itemOf}
								</Each>
							</View>
						</If>
					</View>
				</If>
			</Scroll>
			<Costs parent={properties.parent} family={properties.family} />
		</>
	);
}

type CostsProperties = {
	parent: Session;
	family: Family;
};

function Costs(properties: CostsProperties) {
	const familyTools = FamilyToolsContext();
	const classes = () => familyPanelClasses();
	const count = () => sizeOf(properties.family);
	const own = () => familyTools.costOf(properties.parent.identifier);

	return (
		<View class={classes().costs()}>
			<View class={classes().cost()}>
				<Text class={classes().costName()}>
					{count() === 1 ? t("family.panel.ofOne") : t("family.panel.ofFamily", { count: formatCount(count()) })}
				</Text>
				<Text class={classes().amount()}>{dollars(costOf(properties.family))}</Text>
			</View>
			<View class={classes().cost()}>
				<Text class={classes().costTotal()}>{t("family.panel.all")}</Text>
				<Text class={classes().amount()}>{dollars(costOf(properties.family) + own())}</Text>
			</View>
		</View>
	);
}

type PanelItemProperties = {
	session: Session;
	stops: Stops;

	/** Whether what it asks is open here. */
	isAsking: boolean;
	onAnswer: () => void;
	onOpen: () => void;
};

function PanelItem(properties: PanelItemProperties) {
	const { stops } = properties;
	const { identifier } = properties.session;

	const familyTools = FamilyToolsContext();
	const isCut = signal(false);
	const hasPointer = signal(false);
	const hasKeyboard = signal(false);
	let row: ViewRef | undefined;

	const standing = () => standingOfStarted(properties.session);
	const isLive = () => standing() === "waiting" || standing() === "working";
	const showsStop = computed(() => isLive() && (hasPointer() || hasKeyboard()));
	const classes = () => familyPanelClasses({ rests: !isLive() });
	const number = () => familyPanelClasses({ showsStop: showsStop() }).number();

	/** What is open under the title says what the session asks. */
	const doing = () =>
		isLive() && !(properties.isAsking && standing() === "waiting") ? (properties.session.started?.doing ?? "") : "";

	return (
		<View class={classes().item()} onMouseEnter={() => hasPointer.set(true)} onMouseLeave={() => hasPointer.set(false)}>
			<View
				onFocusIn={() => {
					hasKeyboard.set(true);
					stops.enter();
				}}
				onFocusOut={() => {
					hasKeyboard.set(false);
					stops.leave();
				}}
			>
				<BaseButton
					ref={(element) => {
						row = element;
						stops.keep(identifier, element);
					}}
					testID="panelItem"
					focusable={stops.isCurrent(identifier)}
					accessibilityLabel={describeStarted(properties.session)}
					accessibilityActions={isLive() ? [{ name: "stop", label: t("family.stop") }] : undefined}
					tooltip={
						<Tooltip label={properties.session.title} disabled={!isCut()} align="start" class={classes().whole()} />
					}
					class={classes().session()}
					onPress={properties.onOpen}
					onAccessibilityAction={() => familyTools.stop(identifier)}
				>
					<View class={classes().mark()}>
						<StateMark standing={standing()} />
					</View>
					<View class={classes().texts()}>
						<View class={classes().line()}>
							<SingleLine
								text={properties.session.title}
								class={classes().title()}
								onCutChange={(cut) => isCut.set(cut)}
							/>
							<Text class={number()}>{formatAge(properties.session.ageMinutes)}</Text>
						</View>
						<If when={doing() !== ""}>
							<View class={classes().line()}>
								<SingleLine text={doing()} class={classes().doing()} onCutChange={() => {}} />
								<Text class={classes().number()}>{dollars(properties.session.started?.cost ?? 0)}</Text>
							</View>
						</If>
					</View>
				</BaseButton>
				<If when={showsStop()}>
					<StopStarted
						ref={(element) => stops.keep(identifier, element, "button")}
						focusable={stops.isCurrent(identifier, "button")}
						class={classes().stop()}
						onPress={() => {
							familyTools.stop(identifier);

							if (inputModality() === "keyboard") row?.focus();
						}}
					/>
				</If>
			</View>
			<If when={standing() === "waiting"}>
				<If
					when={properties.isAsking}
					else={<Button label={t("family.panel.answer")} class={classes().answer()} onPress={properties.onAnswer} />}
				>
					<InlineRequest requests={familyTools.requestsOf(identifier)} />
				</If>
			</If>
		</View>
	);
}
