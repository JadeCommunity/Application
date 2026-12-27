import type { Family } from "../../../sessions/family";
import type { Session, Settling } from "../../../sessions/session";
import type { Standing } from "../../atoms/state-mark";
import type { Stops } from "../../stops";

import { Icon } from "@jade/components/icon";
import { Tooltip } from "@jade/components/tooltip";
import { layersIcon, pencilIcon } from "@jade/icons";
import { computed, inputModality, platform, signal, Text, View } from "nsh";
import { Button } from "nsh/base";
import { t } from "nsh/i18n";

import { countLive, sizeOf } from "../../../sessions/family";
import { formatAge, formatCount } from "../../../sessions/format";
import { needsPerson } from "../../../sessions/session";
import { CutText } from "../../atoms/cut-text";
import { StateMark } from "../../atoms/state-mark";
import { besideLine, isTextLarge } from "../../text-size";
import { ROW_BUTTON } from "../listed-session";
import { SessionMenu, sessionMenuActions } from "../session-menu";
import { StopStarted } from "../stop-started";
import { startedRowClasses } from "./classes";

type StartedRowProperties = {
	session: Session;

	/** What is under it, which has no rows here. */
	family?: Family;

	/** The title of the session that started it, when that is not the one that the rows are under. */
	startedBy?: string;

	selected: boolean;

	/** The open session is under it, at any level. */
	holdsOpen: boolean;

	/** Whether the person wrote a text for it and did not send it. The row of the open session leaves the mark out. */
	hasDraft: boolean;

	/** What names it among the stops of the list. */
	stop: string;
	stops: Stops;

	onPress: () => void;

	/** Ends its turn. */
	onStop: () => void;

	/** What its menu does. A deletion asks first. */
	onSettling: (settling: Settling) => void;
	onDelete: () => void;
};

/** What a session does that others can be under. One that ended does nothing. */
export function standingUnder(session: Session, family: Family | undefined): Standing | undefined {
	if (needsPerson(session)) return "waiting";

	if (session.state === "working") return "working";

	return countLive(family) > 0 ? "resting" : undefined;
}

/** A session under the one that started it, on one line. Its button shows under the pointer and with the keyboard. */
export function StartedRow(properties: StartedRowProperties) {
	const { stop, stops } = properties;

	const isCut = signal(false);
	const hasPointer = signal(false);
	const hasKeyboard = signal(false);

	const standing = computed(() => standingUnder(properties.session, properties.family));
	const size = () => sizeOf(properties.family);

	// One that rests or that the host paused has no turn to end. Those under it have a button in its own conversation.
	const canStop = () => properties.session.state === "waiting" || properties.session.state === "working";

	/** The keyboard is on the button that ends the turn. It goes only after that, because the keyboard would go with it. */
	const isOnStop = signal(false);
	const showsStop = computed(() => isOnStop() || (canStop() && (hasPointer() || hasKeyboard())));

	const stopTurn = () => {
		properties.onStop();

		if (inputModality() === "keyboard") stops.focus(stop);
	};

	const showsDraft = computed(() => properties.hasDraft && !properties.selected);

	const showsAge = () => standing() === "waiting" || standing() === undefined;

	const classes = () =>
		startedRowClasses({
			isPhone: !platform.desktop,
			isStacked: isTextLarge() && (showsAge() || size() > 0),
			isMarked: standing() === "waiting" && (properties.selected || properties.holdsOpen),
			isFinished: standing() === undefined,
			holdsOpen: properties.holdsOpen,
			showsStop: showsStop(),
		});

	/** What the row says without words, for screen readers and in the tooltip. */
	const notes = () => {
		const names: string[] = [];

		if (properties.session.wokenTooOften === true) names.push(t("sessionRow.wokenTooOften"));

		if (properties.startedBy !== undefined) names.push(t("started.under", { title: properties.startedBy }));

		if (size() > 0) names.push(t("started.size", { count: formatCount(size()) }));

		if (properties.holdsOpen) names.push(t("started.holdsOpen"));

		if (showsDraft()) names.push(t("sessionRow.draft"));

		return names;
	};

	const label = () => {
		const state = t(`started.state.${standing() ?? "finished"}`);

		return [properties.session.title, state, ...notes()].join(", ");
	};

	const hint = () => [...(isCut() ? [properties.session.title] : []), ...notes()].join("\n");
	const tooltip = <Tooltip placement="right" label={hint()} disabled={hint() === ""} class={classes().whole()} />;

	const session = () => (
		<Button
			ref={(element) => stops.keep(stop, element)}
			testID="startedRow"
			selected={properties.selected}
			focusable={stops.isCurrent(stop)}
			accessibilityLabel={label()}
			accessibilityActions={canStop() ? [{ name: "stop", label: t("started.stop") }] : undefined}
			tooltip={tooltip}
			class={classes().session()}
			onPress={properties.onPress}
			onAccessibilityAction={properties.onStop}
		>
			<CutText
				text={properties.session.title}
				lines={2}
				largeLines={4}
				class={classes().title()}
				onCutChange={(cut) => isCut.set(cut)}
			/>
			<If when={size() > 0}>
				<View testID="startedSize" class={classes().size()} style={besideLine(20)}>
					<Icon glyph={layersIcon} size={12} />
					<Text class={classes().sizeText()}>{formatCount(size())}</Text>
				</View>
			</If>
			<If when={showsDraft()}>
				<View class={classes().draftPlace()} style={besideLine(20)}>
					<Icon glyph={pencilIcon} size={12} class={classes().draft()} />
				</View>
			</If>
			<View class={classes().marks()} style={besideLine(20)}>
				<If when={showsAge()}>
					<Text class={classes().age()}>{formatAge(properties.session.ageMinutes)}</Text>
				</If>
				<If when={standing()}>
					{(shown) => (
						<View class={classes().mark()}>
							<StateMark standing={shown()} />
						</View>
					)}
				</If>
			</View>
		</Button>
	);

	return (
		<View
			class={classes().row()}
			onFocusIn={() => hasKeyboard.set(true)}
			onFocusOut={() => hasKeyboard.set(false)}
			onMouseEnter={() => hasPointer.set(true)}
			onMouseLeave={() => hasPointer.set(false)}
		>
			<SessionMenu actions={sessionMenuActions(properties.session, properties)} trigger={session()} />
			<If when={showsStop()}>
				<StopStarted
					ref={(element) => stops.keep(stop, element, ROW_BUTTON)}
					focusable={stops.isCurrent(stop, ROW_BUTTON)}
					class={classes().stop()}
					onFocusChange={(isFocused) => isOnStop.set(isFocused)}
					onPress={stopTurn}
				/>
			</If>
		</View>
	);
}
