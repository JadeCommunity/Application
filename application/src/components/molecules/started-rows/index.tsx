import type { Families, Family } from "../../../sessions/family";
import type { Session } from "../../../sessions/session";
import type { Stops } from "../../stops";
import type { Accessor } from "nsh";

import { computed, Text, View } from "nsh";
import { Button } from "nsh/base";
import { t } from "nsh/i18n";

import { formatCount } from "../../../sessions/format";
import { OpeningArrow } from "../../atoms/opening-arrow";
import { startedRowsClasses } from "./classes";
import { StartedRow } from "./row";

/** The names of the rows and of the line over the finished ones, for the keyboard. */
export const startedStop = (session: string) => `started/${session}`;
export const finishedStop = (parent: string) => `finished/${parent}`;

/** What the arrows reach under a session, from the top. */
export function startedStops(parent: string, family: Family, showsFinished: boolean): string[] {
	const rows = (sessions: readonly Session[]) => sessions.map(({ identifier }) => startedStop(identifier));

	return [
		...rows([...family.waiting, ...family.working]),
		...(family.finished.length > 0 ? [finishedStop(parent)] : []),
		...(showsFinished ? rows(family.finished) : []),
	];
}

type StartedRowsProperties = {
	/** The session that they are under. */
	parent: string;
	family: Family;
	families: Families;

	/** The title of a session, by its identifier. */
	titleOf: (session: string) => string | undefined;

	/** Whether the finished ones show too. */
	showsFinished: boolean;
	onShowFinished: (shows: boolean) => void;

	/** The identifier of the open session, and of the row here that it is under when it has none. */
	selected?: string;
	holdsOpen?: string;

	stops: Stops;
	onSelect: (session: string) => void;
	onStop: (session: string) => void;
};

/**
 * The sessions under the row of another one in the list, one line each and one level deep, however deep they go: a row
 * says how many are under it, and the panel of its session shows those. One that waits for the person has a line here from
 * any level, so that each request is one press away (T-0204).
 */
export function StartedRows(properties: StartedRowsProperties) {
	const { parent, stops } = properties;
	const live = computed(() => [...properties.family.waiting, ...properties.family.working]);
	const finished = () => properties.family.finished;
	const classes = () => startedRowsClasses({ isFirst: live().length === 0, isLast: !properties.showsFinished });

	const startedBy = (session: string) => {
		const by = properties.families.parents.get(session);

		return by === undefined || by === parent ? undefined : properties.titleOf(by);
	};

	const drawRow = (session: Accessor<Session>, isFirst: () => boolean, isLast: () => boolean) => {
		const { identifier } = session();

		return (
			<StartedRow
				session={session()}
				family={properties.families.under.get(identifier)}
				startedBy={startedBy(identifier)}
				selected={identifier === properties.selected}
				holdsOpen={identifier === properties.holdsOpen}
				isFirst={isFirst()}
				isLast={isLast()}
				stop={startedStop(identifier)}
				stops={stops}
				onPress={() => properties.onSelect(identifier)}
				onStop={() => properties.onStop(identifier)}
			/>
		);
	};

	return (
		<View testID="startedRows" class={classes().base()}>
			<Each of={live()} key={({ identifier }) => identifier}>
				{(session, index) =>
					drawRow(
						session,
						() => index() === 0,
						() => index() === live().length - 1 && finished().length === 0,
					)
				}
			</Each>
			<If when={finished().length > 0}>
				<Button
					ref={(element) => stops.keep(finishedStop(parent), element)}
					testID="finishedHeading"
					focusable={stops.isCurrent(finishedStop(parent))}
					expanded={properties.showsFinished}
					class={classes().heading()}
					onPress={() => properties.onShowFinished(!properties.showsFinished)}
				>
					<Text class={classes().headingLabel()}>{t("started.finished")}</Text>
					<Text class={classes().count()}>{formatCount(finished().length)}</Text>
					<OpeningArrow isOpen={properties.showsFinished} />
				</Button>
			</If>
			<If when={properties.showsFinished}>
				<Each of={finished()} key={({ identifier }) => identifier}>
					{(session, index) =>
						drawRow(
							session,
							() => false,
							() => index() === finished().length - 1,
						)
					}
				</Each>
			</If>
		</View>
	);
}
