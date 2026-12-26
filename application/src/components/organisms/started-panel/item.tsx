import type { Session } from "../../../sessions/session";
import type { StartedWork } from "../../../sessions/started";
import type { Stops } from "../../stops";
import type { JSX, ViewRef } from "nsh";

import { Icon } from "@jade/components/icon";
import { Tooltip } from "@jade/components/tooltip";
import { checkIcon, circleStopIcon, layersIcon } from "@jade/icons";
import { computed, inputModality, platform, signal, Text, View } from "nsh";
import { Button } from "nsh/base";
import { t } from "nsh/i18n";

import { isOneOf } from "../../../host/known";
import { nameAgent } from "../../../sessions/agents";
import { countLive, sizeOf } from "../../../sessions/family";
import { formatAge, formatCost, formatCount, shortenPaths } from "../../../sessions/format";
import { CutText } from "../../atoms/cut-text";
import { StateMark } from "../../atoms/state-mark";
import { ROW_BUTTON } from "../../molecules/listed-session";
import { standingUnder } from "../../molecules/started-rows/row";
import { StopStarted } from "../../molecules/stop-started";
import { TOLD_REASONS } from "../../molecules/turn-status/reasons";
import { OtherSessionsContext } from "../../other-sessions";
import { StartedToolsContext } from "../../started-tools";
import { besideLine, isTextLarge } from "../../text-size";
import { startedItemClasses } from "./classes";

type StartedItemProperties = {
	session: Session;

	/** What the host says of it. There is nothing of one that is further down, or of a host that does not say it. */
	work?: StartedWork;

	/** The title of the session that started it, when that is not the open one. */
	startedBy?: string;

	/** What it asks is open under its line, so the line does not repeat it. */
	isAsking?: boolean;

	/** It is not among others. */
	isAlone?: boolean;

	stops: Stops;

	/** What stands under its line: the request, or the button that opens that. */
	children?: JSX.Element;
};

/** A session that the open one started, with what it does now. A press opens it in the place of the open one. */
export function StartedItem(properties: StartedItemProperties) {
	let row: ViewRef | undefined;

	const { stops } = properties;
	const { identifier } = properties.session;
	const tools = StartedToolsContext();
	const others = OtherSessionsContext();

	const isCut = signal(false);
	const hasPointer = signal(false);
	const hasKeyboard = signal(false);

	const family = () => tools.families().under.get(identifier);
	const standing = computed(() => standingUnder(properties.session, family()));
	const size = () => sizeOf(family());
	const canStop = () => properties.session.state === "waiting" || properties.session.state === "working";
	const showsStop = computed(() => canStop() && (hasPointer() || hasKeyboard()));

	const classes = () =>
		startedItemClasses({
			isLarge: isTextLarge(),
			isOver: standing() === undefined,
			showsStop: showsStop(),
			isAlone: properties.isAlone,
			touch: !platform.desktop,
		});

	/** Why its turn ended before its answer, as its own conversation says it. */
	const ending = () => {
		const { lastTurn } = properties.work ?? {};
		const agent = nameAgent(properties.session.agent);

		if (standing() !== undefined || !lastTurn || lastTurn.stopReason === "turnEnded") return undefined;

		return isOneOf(TOLD_REASONS, lastTurn.stopReason)
			? t(`turn.${lastTurn.stopReason}`, { agent })
			: t("notifications.failed.other", { agent });
	};

	const doing = () => {
		if (properties.isAsking === true) return undefined;

		if (properties.session.wokenTooOften === true) return t("sessionRow.wokenTooOften");

		if (standing() === "waiting") return properties.work?.waiting.at(0)?.title;

		if (standing() === "working") {
			const activity = properties.work?.activity;

			return activity && shortenPaths(activity, properties.session.folder);
		}

		if (standing() === "resting") {
			const count = countLive(family());

			return count === 1 ? t("started.waitsForOne") : t("started.waitsFor", { count: formatCount(count) });
		}

		return ending();
	};

	/** What a line under the title says. The one that started it matters more than what it asks. */
	const detail = () =>
		properties.startedBy === undefined ? doing() : t("started.under", { title: properties.startedBy });

	const age = () => {
		const minutes = properties.work?.minutes ?? (standing() === "working" ? undefined : properties.session.ageMinutes);

		return minutes === undefined ? undefined : formatAge(minutes);
	};

	const cost = () => {
		const amount = properties.work?.cost;

		return amount && formatCost(amount);
	};

	const label = () => {
		const state = t(`started.state.${standing() ?? "finished"}`);
		const parts = [properties.session.title, ending() ?? state, ending() === undefined ? detail() : undefined];

		if (size() > 0) parts.push(t("started.size", { count: formatCount(size()) }));

		return [...parts, age(), cost()].filter((part) => part !== undefined).join(", ");
	};

	const tooltip = (
		<Tooltip label={properties.session.title} disabled={!isCut()} align="start" class={classes().whole()} />
	);

	const stop = () => {
		tools.stop(identifier);

		// The button goes with the turn.
		if (inputModality() === "keyboard") row?.focus();
	};

	return (
		<View class={classes().base()} onMouseEnter={() => hasPointer.set(true)} onMouseLeave={() => hasPointer.set(false)}>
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
				<Button
					ref={(element) => {
						row = element;
						stops.keep(identifier, element);
					}}
					testID="startedItem"
					focusable={stops.isCurrent(identifier)}
					// One that is gone since the press went down opens nothing.
					disabled={others.find(identifier) === undefined}
					accessibilityLabel={label()}
					accessibilityActions={canStop() ? [{ name: "stop", label: t("started.stop") }] : undefined}
					tooltip={tooltip}
					class={classes().session()}
					onPress={() => tools.open(identifier)}
					onAccessibilityAction={stop}
				>
					<View class={classes().mark()} style={besideLine(22)}>
						<If
							when={standing()}
							else={
								<Icon
									glyph={ending() === undefined ? checkIcon : circleStopIcon}
									size={14}
									class={classes().markIcon()}
								/>
							}
						>
							{(shown) => <StateMark standing={shown()} />}
						</If>
					</View>
					<View class={classes().texts()}>
						<View class={classes().line()}>
							<CutText
								text={properties.session.title}
								lines={2}
								largeLines={4}
								class={classes().title()}
								onCutChange={(cut) => isCut.set(cut)}
							/>
							<If when={size() > 0}>
								<View class={classes().size()} style={besideLine(22)}>
									<Icon glyph={layersIcon} size={12} />
									<Text class={classes().number()}>{formatCount(size())}</Text>
								</View>
							</If>
							<If when={detail() === undefined ? cost() : undefined}>
								{(amount) => <Text class={classes().number()}>{amount()}</Text>}
							</If>
							<If when={age()}>{(text) => <Text class={classes().number()}>{text()}</Text>}</If>
						</View>
						<If when={detail()}>
							{(text) => (
								<View class={classes().line()}>
									<CutText text={text()} lines={1} largeLines={2} class={classes().doing()} onCutChange={() => {}} />
									<If when={cost()}>{(amount) => <Text class={startedItemClasses().number()}>{amount()}</Text>}</If>
								</View>
							)}
						</If>
					</View>
				</Button>
				<If when={showsStop()}>
					<StopStarted
						ref={(element) => stops.keep(identifier, element, ROW_BUTTON)}
						focusable={stops.isCurrent(identifier, ROW_BUTTON)}
						class={classes().stop()}
						onPress={stop}
					/>
				</If>
			</View>
			{properties.children}
		</View>
	);
}
