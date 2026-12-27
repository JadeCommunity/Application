import type { Family } from "../../../sessions/family";
import type { Session, Settling } from "../../../sessions/session";
import type { Standing } from "../../atoms/state-mark";
import type { SwipeAction } from "../../atoms/swiped-row";
import type { RowStop } from "../listed-session";

import { Icon } from "@jade/components/icon";
import { checkIcon, pauseIcon, pencilIcon } from "@jade/icons";
import { computed, platform, Text, View } from "nsh";
import { t } from "nsh/i18n";

import { ageOf, countLive, standingOf } from "../../../sessions/family";
import { describeAge, formatAge, formatCount } from "../../../sessions/format";
import { needsPerson, settlesLater, settlingName, settlingOf } from "../../../sessions/session";
import { LineCounts } from "../../atoms/line-counts";
import { StateMark } from "../../atoms/state-mark";
import { SwipedRow } from "../../atoms/swiped-row";
import { describePlace } from "../../describe-place";
import { SETTLING_ICONS } from "../../settling-icons";
import { summarizeFamily } from "../../summarize-family";
import { ListedSession } from "../listed-session";
import { SessionMenu, sessionMenuActions } from "../session-menu";
import { sessionRowClasses } from "./classes";

type SessionRowProperties = RowStop & {
	session: Session;

	selected: boolean;

	/** Whether the person wrote a text for it and did not send it. The row of the open session leaves the mark out. */
	hasDraft: boolean;

	/** The sessions under it, and whether they show there. What folds them is only here while there are rows to fold. */
	family?: Family;
	isUnfolded?: boolean;
	onFoldChange?: (isOpen: boolean) => void;

	/** The open session is under it and has no row in sight. */
	holdsOpen?: boolean;

	/** Whether the session went to another group. The row says to which, and its button takes the session back. */
	left: boolean;

	onPress: () => void;

	/** The person settles the session or brings it back. */
	onSettling: (settling: Settling) => void;

	/** Deletes the session after a question. */
	onDelete: () => void;

	/** Whether a finger moved it away from the button behind it, or any row. */
	isSwiped: boolean;
	isAnySwiped: boolean;
	onSwipedChange: (isSwiped: boolean) => void;
};

/**
 * A session in the list, with what it does, and the button that settles it or brings it back. A finger has a swipe for that
 * (D-0170). The menu of the row has it too, and deletes the session, which no swipe does.
 */
export function SessionRow(properties: SessionRowProperties) {
	const classes = () => sessionRowClasses({ selected: properties.selected || properties.holdsOpen === true });

	const action = () => {
		const settling = settlingOf(properties.session);

		if (!settling) return undefined;

		const name = settlingName(properties.session);

		return { label: t(`session.${name}`), icon: SETTLING_ICONS[name], run: () => properties.onSettling(settling) };
	};

	const isPaused = () => properties.session.queuePaused === true;
	const showsDraft = computed(() => properties.hasDraft && !properties.selected);

	const settlesAfterTurn = () => properties.session.settlesAfterTurn === true;

	/** What it does itself while those under it show, and otherwise what needs the person most among all of them. */
	const standing = computed(() => {
		const { session, family } = properties;

		if (properties.isUnfolded !== true || needsPerson(session)) return standingOf(session, family);

		return session.state === "active" && countLive(family) > 0 ? "resting" : session.state;
	});

	const mark = (): Standing | undefined => {
		const shown = standing();

		return shown === "active" || shown === "settled" ? undefined : shown;
	};

	// A turn that runs changes the session all the time, so its age says nothing.
	const ageMinutes = computed(() => {
		if (standing() === "working" || standing() === "resting") return undefined;

		return properties.isUnfolded === true
			? properties.session.ageMinutes
			: ageOf(properties.session, properties.family);
	});

	/** How many go on. The panel has those that ended, so with nothing else the row is that of a session that started none. */
	const summary = () => {
		const { family } = properties;

		return family && countLive(family) > 0 ? summarizeFamily({ ...family.counts, finished: 0 }) : undefined;
	};

	/** Where it works stands in the place of its host, unless others go on under it. */
	const detail = () => {
		const shown = marks();

		return summary() ?? (shown && describePlace(shown));
	};

	const state = () => {
		const shown = standing();
		const name = shown === "resting" ? t("started.state.resting") : t(`sessionRow.${shown}`);
		const minutes = ageMinutes();

		return minutes === undefined ? name : t("sessionRow.since", { state: name, age: describeAge(minutes) });
	};

	const notes = () => {
		const names: string[] = [];

		if (properties.holdsOpen === true) names.push(t("started.holdsOpen"));

		if (settlesAfterTurn()) names.push(t("sessionRow.settlesAfterTurn"));

		if (isPaused())
			names.push(t(properties.session.wokenTooOften === true ? "sessionRow.wokenTooOften" : "sessionRow.queuePaused"));

		if (showsDraft()) names.push(t("sessionRow.draft"));

		return names;
	};

	/** What the plugin of git says about it. Without that plugin, or without git, there is nothing (D-0175). */
	const marks = () => properties.session.marks;

	const changesLabel = () => {
		const { linesAdded: added = 0, linesRemoved: removed = 0 } = marks() ?? {};

		if (added + removed === 0) return undefined;

		return t("sessionRow.changes", { added: formatCount(added), removed: formatCount(removed) });
	};

	const age = () => {
		const minutes = ageMinutes();

		if (minutes === undefined) return undefined;

		return properties.left ? t(`sessionRow.${properties.session.state}`) : formatAge(minutes);
	};

	const menuActions = () => sessionMenuActions(properties.session, properties);

	const swipe = (): SwipeAction | undefined => {
		const settles = action();

		if (!settles) return undefined;

		return {
			name: "swipedSettling",
			label: settles.label,
			icon: settles.icon,
			tone: "primary",
			// One with a turn settles when that ends.
			keepsRow: settlesLater(properties.session),
			run: async () => settles.run(),
		};
	};

	const row = () => (
		<ListedSession
			session={properties.session}
			selected={properties.selected}
			left={properties.left}
			stop={properties.stop}
			stops={properties.stops}
			state={state()}
			notes={notes()}
			summary={detail()}
			fold={properties.onFoldChange && { isOpen: properties.isUnfolded === true, onChange: properties.onFoldChange }}
			marks={(look) => (
				<>
					<If when={showsDraft()}>
						<Icon glyph={pencilIcon} size={12} class={look().draft()} />
					</If>
					<If when={isPaused()}>
						<View testID="pausedMark" class={classes().paused()}>
							<Icon glyph={pauseIcon} size={12} class={classes().pausedIcon()} />
						</View>
					</If>
					<If when={age()}>{(text) => <Text class={look().age()}>{text()}</Text>}</If>
					<If when={mark()}>
						{(shown) => (
							<View class={look().marks()}>
								<If when={settlesAfterTurn()}>
									<View testID="settlingMark">
										<Icon glyph={checkIcon} size={12} class={classes().settling()} />
									</View>
								</If>
								<If when={shown() === "waiting"} else={<StateMark standing={shown()} />}>
									<View testID="waitingRing" class={classes().waitingRing()}>
										<StateMark standing="waiting" />
									</View>
								</If>
							</View>
						)}
					</If>
				</>
			)}
			changes={
				<If when={marks()}>{(shown) => <LineCounts added={shown().linesAdded} removed={shown().linesRemoved} />}</If>
			}
			changesLabel={changesLabel()}
			action={action()}
			around={(session) => (
				<SessionMenu
					actions={menuActions()}
					disabled={properties.isAnySwiped}
					trigger={platform.desktop ? session() : <View class={classes().lifted()}>{session()}</View>}
				/>
			)}
			onPress={() => {
				// As in Mail, a press only closes what a swipe opened.
				if (properties.isAnySwiped) return properties.onSwipedChange(false);

				properties.onPress();
			}}
		/>
	);

	return (
		<If when={!platform.desktop} else={row()}>
			<View class={classes().swiped()}>
				<SwipedRow action={swipe()} isOpen={properties.isSwiped} onOpenChange={properties.onSwipedChange}>
					<View class={classes().ground()}>{row()}</View>
				</SwipedRow>
			</View>
		</If>
	);
}
