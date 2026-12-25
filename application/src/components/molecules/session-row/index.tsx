import type { Session, Settling } from "../../../sessions/session";
import type { RowStop } from "../listed-session";

import { Icon } from "@jade/components/icon";
import { checkIcon, pauseIcon, pencilIcon } from "@jade/icons";
import { computed, Text, View } from "nsh";
import { t } from "nsh/i18n";

import { describeAge, formatAge, formatCount } from "../../../sessions/format";
import { settlingName, settlingOf } from "../../../sessions/session";
import { SETTLING_ICONS } from "../../settling-icons";
import { ListedSession } from "../listed-session";
import { sessionRowClasses } from "./classes";

type SessionRowProperties = RowStop & {
	session: Session;

	selected: boolean;

	/** Whether the person wrote a text for it and did not send it. The row of the open session leaves the mark out. */
	hasDraft: boolean;

	/** Whether the session went to another group. The row says to which, and its button takes the session back. */
	left: boolean;

	onPress: () => void;

	/** The person settles the session or brings it back. */
	onSettling: (settling: Settling) => void;
};

/** A session in the list, with what it does, and the button that settles it or brings it back. */
export function SessionRow(properties: SessionRowProperties) {
	const classes = () => sessionRowClasses({ selected: properties.selected });

	const action = () => {
		const settling = settlingOf(properties.session);

		if (!settling) return undefined;

		const name = settlingName(properties.session);

		return { label: t(`session.${name}`), icon: SETTLING_ICONS[name], run: () => properties.onSettling(settling) };
	};

	const isPaused = () => properties.session.queuePaused === true;
	const showsDraft = computed(() => properties.hasDraft && !properties.selected);

	const settlesAfterTurn = () => properties.session.settlesAfterTurn === true;
	const hasTurn = () => properties.session.state === "working" || properties.session.state === "waiting";

	// A turn that runs changes the session all the time, so its age says nothing.
	const aged = () => (properties.session.state === "working" ? undefined : properties.session);

	const state = () => {
		const name = t(`sessionRow.${properties.session.state}`);
		const session = aged();

		return session ? t("sessionRow.since", { state: name, age: describeAge(session.ageMinutes) }) : name;
	};

	const notes = () => {
		const names: string[] = [];

		if (settlesAfterTurn()) names.push(t("sessionRow.settlesAfterTurn"));

		if (isPaused()) names.push(t("sessionRow.queuePaused"));

		if (showsDraft()) names.push(t("sessionRow.draft"));

		return names;
	};

	const lines = () => ({ added: properties.session.linesAdded, removed: properties.session.linesRemoved });

	const changesLabel = () => {
		const { added, removed } = lines();

		if (added + removed === 0) return undefined;

		return t("sessionRow.changes", { added: formatCount(added), removed: formatCount(removed) });
	};

	const age = () => {
		const session = aged();

		if (!session) return undefined;

		return properties.left ? t(`sessionRow.${session.state}`) : formatAge(session.ageMinutes);
	};

	return (
		<ListedSession
			session={properties.session}
			selected={properties.selected}
			left={properties.left}
			stop={properties.stop}
			stops={properties.stops}
			state={state()}
			notes={notes()}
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
					<If when={hasTurn()}>
						<View class={look().marks()}>
							<If when={settlesAfterTurn()}>
								<View testID="settlingMark">
									<Icon glyph={checkIcon} size={12} class={classes().settling()} />
								</View>
							</If>
							<If when={properties.session.state === "waiting"}>
								<View testID="waitingRing" class={classes().waitingRing()}>
									<View testID="waitingMark" class={classes().waiting()} />
								</View>
							</If>
							<If when={properties.session.state === "working"}>
								<View testID="workingMark" class={classes().working()} />
							</If>
						</View>
					</If>
				</>
			)}
			changes={
				<>
					<If when={lines().added > 0}>
						<Text class={classes().added()}>{`+${formatCount(lines().added)}`}</Text>
					</If>
					<If when={lines().removed > 0}>
						<Text class={classes().removed()}>{`−${formatCount(lines().removed)}`}</Text>
					</If>
				</>
			}
			changesLabel={changesLabel()}
			action={action()}
			onPress={properties.onPress}
		/>
	);
}
