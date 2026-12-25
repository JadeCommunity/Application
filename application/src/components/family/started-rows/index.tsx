import type { Family } from "../../../sessions/family";
import type { Session } from "../../../sessions/session";
import type { Stops } from "../../stops";

import { SingleLine } from "@jade/components/single-line";
import { Tooltip } from "@jade/components/tooltip";
import { computed, signal, Text, View } from "nsh";
import { Button } from "nsh/base";
import { t } from "nsh/i18n";

import { shownOf } from "../../../sessions/family";
import { formatAge, formatCount } from "../../../sessions/format";
import { OpeningArrow } from "../../atoms/opening-arrow";
import { StateMark } from "../state-mark";
import { StopStarted } from "../stop-button";
import { describeStarted, standingOfStarted } from "../texts";
import { startedRowsClasses } from "./classes";

/** The names of the rows for the keyboard. */
export const startedStop = (session: string) => `started/${session}`;
export const finishedStop = (parent: string) => `finished/${parent}`;

/** What the arrows reach under a session, from the top. */
export function startedStops(parent: string, family: Family, showsFinished: boolean): string[] {
	return [
		...shownOf(family).map(({ identifier }) => startedStop(identifier)),
		...(family.finished.length > 0 ? [finishedStop(parent)] : []),
		...(showsFinished ? family.finished.map(({ identifier }) => startedStop(identifier)) : []),
	];
}

type StartedRowsProperties = {
	/** The session that started them. */
	parent: string;
	family: Family;

	/** Whether the finished ones show too. */
	showsFinished: boolean;
	onShowFinished: (shows: boolean) => void;

	/** The identifier of the open session. */
	selected?: string;

	stops: Stops;
	onSelect: (session: string) => void;
	onStop: (session: string) => void;
};

/** The sessions that a session started, one line each, under its row in the list. The finished ones are behind a line. */
export function StartedRows(properties: StartedRowsProperties) {
	const { parent, stops } = properties;
	const shown = computed(() => shownOf(properties.family));
	const hasFinished = () => properties.family.finished.length > 0;

	const isFirst = (index: number) => index === 0;
	const classes = () => startedRowsClasses({ isFirst: shown().length === 0, isLast: !properties.showsFinished });

	return (
		<View testID="startedRows" class={classes().base()}>
			<Each of={shown()} key={({ identifier }) => identifier}>
				{(session, index) => (
					<StartedRow
						session={session()}
						selected={session().identifier === properties.selected}
						isFirst={isFirst(index())}
						isLast={index() === shown().length - 1 && !hasFinished()}
						stops={stops}
						onPress={() => properties.onSelect(session().identifier)}
						onStop={() => properties.onStop(session().identifier)}
					/>
				)}
			</Each>
			<If when={hasFinished()}>
				<Button
					ref={(element) => stops.keep(finishedStop(parent), element)}
					testID="finishedHeading"
					focusable={stops.isCurrent(finishedStop(parent))}
					expanded={properties.showsFinished}
					class={classes().heading()}
					onPress={() => properties.onShowFinished(!properties.showsFinished)}
				>
					<Text class={classes().headingLabel()}>{t("family.groups.finished")}</Text>
					<Text class={classes().count()}>{formatCount(properties.family.finished.length)}</Text>
					<OpeningArrow isOpen={properties.showsFinished} />
				</Button>
			</If>
			<If when={properties.showsFinished}>
				<Each of={properties.family.finished} key={({ identifier }) => identifier}>
					{(session, index) => (
						<StartedRow
							session={session()}
							selected={session().identifier === properties.selected}
							isFirst={false}
							isLast={index() === properties.family.finished.length - 1}
							stops={stops}
							onPress={() => properties.onSelect(session().identifier)}
							onStop={() => properties.onStop(session().identifier)}
						/>
					)}
				</Each>
			</If>
		</View>
	);
}

type StartedRowProperties = {
	session: Session;
	selected: boolean;

	/** Whether it is at an end of the list, whose corners are larger. */
	isFirst: boolean;
	isLast: boolean;

	stops: Stops;
	onPress: () => void;
	onStop: () => void;
};

function StartedRow(properties: StartedRowProperties) {
	const { stops } = properties;
	const stop = startedStop(properties.session.identifier);

	const isCut = signal(false);
	const hasPointer = signal(false);
	const hasKeyboard = signal(false);

	const standing = () => standingOfStarted(properties.session);
	const isLive = () => standing() === "waiting" || standing() === "working";
	const showsStop = computed(() => isLive() && (hasPointer() || hasKeyboard()));

	const classes = () =>
		startedRowsClasses({ isFirst: properties.isFirst, isLast: properties.isLast, rests: !isLive() });

	return (
		<View
			class={["group", classes().row()].join(" ")}
			onFocusIn={() => hasKeyboard.set(true)}
			onFocusOut={() => hasKeyboard.set(false)}
			onMouseEnter={() => hasPointer.set(true)}
			onMouseLeave={() => hasPointer.set(false)}
		>
			<Button
				ref={(element) => stops.keep(stop, element)}
				testID="startedRow"
				selected={properties.selected}
				focusable={stops.isCurrent(stop)}
				accessibilityLabel={describeStarted(properties.session)}
				accessibilityActions={isLive() ? [{ name: "stop", label: t("family.stop") }] : undefined}
				tooltip={
					<Tooltip placement="right" label={properties.session.title} disabled={!isCut()} class={classes().whole()} />
				}
				class={classes().session()}
				onPress={properties.onPress}
				onAccessibilityAction={properties.onStop}
			>
				<SingleLine text={properties.session.title} class={classes().title()} onCutChange={(cut) => isCut.set(cut)} />
				<View class={startedRowsClasses({ showsStop: showsStop() }).marks()}>
					<If when={standing() !== "working"}>
						<Text class={classes().age()}>{formatAge(properties.session.ageMinutes)}</Text>
					</If>
					<If when={standing() !== "finished"}>
						<StateMark standing={standing()} />
					</If>
				</View>
			</Button>
			<If when={showsStop()}>
				<StopStarted
					ref={(element) => stops.keep(stop, element, "button")}
					focusable={stops.isCurrent(stop, "button")}
					class={classes().stop()}
					onPress={properties.onStop}
				/>
			</If>
		</View>
	);
}
