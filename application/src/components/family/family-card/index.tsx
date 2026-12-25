import type { Session } from "../../../sessions/session";
import type { Stops } from "../../stops";
import type { FamilyTools } from "../context";
import type { LayoutAnimationAnimation, ViewRef } from "nsh";

import { Icon } from "@jade/components/icon";
import { SingleLine } from "@jade/components/single-line";
import { Tooltip } from "@jade/components/tooltip";
import { layersIcon } from "@jade/icons";
import { computed, effect, reduceMotion, Scroll, signal, Text, untracked, View } from "nsh";
import { Button } from "nsh/base";
import { t } from "nsh/i18n";

import { costOf, familyOf, shownOf, sizeOf } from "../../../sessions/family";
import { formatCost, formatCount } from "../../../sessions/format";
import { OpeningArrow } from "../../atoms/opening-arrow";
import { fadeWithLessMotion, spring } from "../../motion";
import { createStops } from "../../stops";
import { FamilyToolsContext } from "../context";
import { StateMark } from "../state-mark";
import { StopStarted } from "../stop-button";
import { describeStarted, standingOfStarted, summarizeFamily } from "../texts";
import { EDGE, familyCardClasses, GAP, LINE } from "./classes";

// better-motion: 0.3 s is its spring for something small, and the card is on the field that the person writes in.
const MOVE = spring(0.3);

/** Over how many points the rows fade out where more of them are, and how much of the next one shows there. */
const FADE = 16;
const CUT_LINE = 20;

const FINISHED = "finished";

const heightOf = (count: number) => (count === 0 ? 0 : count * LINE + (count - 1) * GAP);
const dollars = (amount: number) => formatCost({ amount, currency: "USD" });

type FamilyCardProperties = {
	/** The session that started them. */
	parent: string;

	/** The card of a request is over it. */
	isUnder: boolean;

	/** The most that the rows take of the screen, in points. */
	maxHeight: number;

	/** The card gets higher by `growth` points, or lower, with that motion or at once. */
	onMove: (growth: number, transition?: LayoutAnimationAnimation) => void;

	/** The card takes that many points from now on. It comes with the change, so that nothing else moves after it. */
	onHeight: (points: number) => void;

	/** The caret is for the composer again. */
	onLeave: () => void;

	/** Takes what moves the keyboard to the line that opens the card. */
	focusRef?: (focus: () => void) => void;
};

/** The sessions that a session started, on the top edge of its composer. One line stands for them until it is opened. */
export function FamilyCard(properties: FamilyCardProperties) {
	let card: ViewRef | undefined;
	let head: ViewRef | undefined;

	const { parent } = properties;
	const familyTools = FamilyToolsContext();
	const family = computed(() => familyOf(familyTools.families(), parent));
	const isOpen = () => familyTools.isCardOpen(parent);
	const showsFinished = () => familyTools.isFinishedOpen(parent);

	const rows = computed(() => [...shownOf(family()), ...(showsFinished() ? family().finished : [])]);
	const hasFinished = () => family().finished.length > 0;

	/** The rows under the line that is always there. The one of the finished sessions is among them. */
	const lineCount = () => rows().length + (hasFinished() ? 1 : 0);

	const rowsHeight = computed(() => {
		if (!isOpen()) return 0;

		const whole = heightOf(lineCount());

		if (whole <= properties.maxHeight) return whole;

		// It ends in the middle of the row that does not fit.
		const fitting = Math.floor((properties.maxHeight - CUT_LINE) / (LINE + GAP));

		return fitting * (LINE + GAP) + CUT_LINE;
	});

	const height = computed(() => EDGE + LINE + (rowsHeight() === 0 ? 0 : GAP + rowsHeight()));
	let shown = untracked(height);

	properties.onHeight(shown);

	effect(() => {
		const growth = height() - shown;

		if (growth === 0) return;

		shown = height();

		untracked(() => {
			properties.onHeight(shown);

			if (reduceMotion()) return properties.onMove(growth);

			card?.animateLayout(MOVE);
			properties.onMove(growth, MOVE);
		});
	});

	const stops = createStops({
		order: () => [
			...shownOf(family()).map(({ identifier }) => identifier),
			...(hasFinished() ? [FINISHED] : []),
			...(showsFinished() ? family().finished.map(({ identifier }) => identifier) : []),
		],
		buttons: ["button"],
		start: () => undefined,
		follow: () => undefined,
		onReach: (stop) => stops.element(stop)?.reveal({ vertical: "nearest", animated: false }),
		onSide: (stop, direction) => {
			if (stop === FINISHED) familyTools.setFinishedOpen(parent, direction === "right");
		},
		onPastEnd: () => properties.onLeave(),
	});

	properties.focusRef?.(() => head?.focus());

	const toggle = (open: boolean) => {
		fadeWithLessMotion();
		familyTools.setCardOpen(parent, open);
	};

	const classes = () => familyCardClasses({ isUnder: properties.isUnder });

	return (
		<View ref={(element) => (card = element)} testID="familyCard" class={classes().base()} style={{ height: height() }}>
			<View class={classes().surface()} />
			<View class={classes().content()}>
				<View class={classes().lines()}>
					<Button
						ref={(element) => (head = element)}
						testID="familyHead"
						expanded={isOpen()}
						accessibilityLabel={`${t("family.title")}, ${summarizeFamily(family())}`}
						class={classes().head()}
						onPress={() => toggle(!isOpen())}
					>
						<Icon glyph={layersIcon} size={14} class={classes().headIcon()} />
						<Text class={classes().headText()}>{summarizeFamily(family())}</Text>
						<Text class={classes().cost()}>{dollars(costOf(family()))}</Text>
						<OpeningArrow isOpen={isOpen()} />
					</Button>
					<If when={isOpen()}>
						<Scroll
							role="group"
							accessibilityLabel={t("family.label", { title: familyTools.find(parent)?.title ?? "" })}
							fadingEdgeLength={FADE}
							class={classes().rows()}
							contentClass={classes().rowsContent()}
							style={{ height: rowsHeight() }}
							onFocusIn={stops.enter}
							onFocusOut={() => void stops.leave()}
						>
							<Each of={shownOf(family())} key={({ identifier }) => identifier}>
								{(session) => <CardRow session={session()} stops={stops} />}
							</Each>
							<If when={hasFinished()}>
								<Button
									ref={(element) => stops.keep(FINISHED, element)}
									testID="finishedHeading"
									focusable={stops.isCurrent(FINISHED)}
									expanded={showsFinished()}
									class={familyCardClasses({ isUnder: true }).head()}
									onPress={() => familyTools.setFinishedOpen(parent, !showsFinished())}
								>
									<StateMark standing="finished" />
									<Text class={classes().headText()}>{t("family.groups.finished")}</Text>
									<Text class={classes().cost()}>{formatCount(family().finished.length)}</Text>
									<OpeningArrow isOpen={showsFinished()} />
								</Button>
							</If>
							<If when={showsFinished()}>
								<Each of={family().finished} key={({ identifier }) => identifier}>
									{(session) => <CardRow session={session()} stops={stops} />}
								</Each>
							</If>
						</Scroll>
					</If>
				</View>
			</View>
		</View>
	);
}

/** Whether a session started others, so that the card has something to show. */
export function hasFamily(familyTools: FamilyTools, session: string): boolean {
	return sizeOf(familyOf(familyTools.families(), session)) > 0;
}

type CardRowProperties = {
	session: Session;
	stops: Stops;
};

function CardRow(properties: CardRowProperties) {
	const { stops } = properties;
	const { identifier } = properties.session;

	const familyTools = FamilyToolsContext();
	const isCut = signal(false);
	const hasPointer = signal(false);
	const hasKeyboard = signal(false);

	const standing = () => standingOfStarted(properties.session);
	const isLive = () => standing() === "waiting" || standing() === "working";
	const showsStop = computed(() => isLive() && (hasPointer() || hasKeyboard()));
	const doing = () => (isLive() ? (properties.session.started?.doing ?? "") : "");
	const classes = () => familyCardClasses({ isUnder: true, rests: !isLive() });

	return (
		<View
			class={classes().row()}
			onFocusIn={() => hasKeyboard.set(true)}
			onFocusOut={() => hasKeyboard.set(false)}
			onMouseEnter={() => hasPointer.set(true)}
			onMouseLeave={() => hasPointer.set(false)}
		>
			<Button
				ref={(element) => stops.keep(identifier, element)}
				testID="cardRow"
				focusable={stops.isCurrent(identifier)}
				accessibilityLabel={describeStarted(properties.session)}
				accessibilityActions={isLive() ? [{ name: "stop", label: t("family.stop") }] : undefined}
				tooltip={
					<Tooltip placement="top" label={properties.session.title} disabled={!isCut()} class={classes().whole()} />
				}
				class={classes().session()}
				onPress={() => familyTools.open(identifier)}
				onAccessibilityAction={() => familyTools.stop(identifier)}
			>
				<StateMark standing={standing()} />
				<SingleLine text={properties.session.title} class={classes().title()} onCutChange={(cut) => isCut.set(cut)} />
				<If when={doing() !== ""} else={<View class={classes().doing()} />}>
					<SingleLine text={doing()} class={classes().doing()} onCutChange={() => {}} />
				</If>
				<Text class={classes().cost()}>{dollars(properties.session.started?.cost ?? 0)}</Text>
			</Button>
			<If when={showsStop()}>
				<StopStarted
					ref={(element) => stops.keep(identifier, element, "button")}
					focusable={stops.isCurrent(identifier, "button")}
					class={classes().stop()}
					onPress={() => familyTools.stop(identifier)}
				/>
			</If>
		</View>
	);
}
