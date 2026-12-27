import type { Families } from "../../../sessions/family";
import type { Session, Settling } from "../../../sessions/session";
import type { Stops } from "../../stops";
import type { Accessor, JSX } from "nsh";

import { computed, effect, platform, signal, View } from "nsh";
import { t } from "nsh/i18n";

import { formatCount } from "../../../sessions/format";
import { RailRow, RailStart } from "../../atoms/rail";
import { createReveal } from "../../reveal";
import { growing } from "../../text-size";
import { startedRowsClasses } from "./classes";
import { createPlaces } from "./places";
import { StartedRow } from "./row";

/** The height of a row with a title of one line, which a finger needs more of, in points. */
const ROW_HEIGHT = platform.desktop ? 28 : 44;

/** From where the rail begins under the arrow in the row above, in points. */
const underArrow = () => -(growing(18) / 2 - 2);

/** The middle of the first line of a row, in points from its top. */
const rowMiddle = () => (ROW_HEIGHT - 20 + growing(20)) / 2;

/** The name of a row, for the keyboard. */
export const startedStop = (session: string) => `started/${session}`;

type StartedRowsProperties = {
	/** The session that they are under. */
	parent: Session;

	/** Those that have a row, from the top. */
	rows: readonly Session[];

	families: Families;

	/** The title of a session, by its identifier. */
	titleOf: (session: string) => string | undefined;

	/** Whether the person wrote a text for a session and did not send it. */
	hasDraft: (session: string) => boolean;

	/** The identifier of the open session, and of the row here that it is under when it has none. */
	selected?: string;
	holdsOpen?: string;

	stops: Stops;
	onSelect: (session: string) => void;
	onStop: (session: string) => void;

	/** The person settles a session or brings it back, or deletes it after a question. */
	onSettling: (session: Session, settling: Settling) => void;
	onDelete: (session: string) => void;
};

/**
 * The sessions under the row of another one in the list, on the rail that the steps of a run have (T-0236). They have one
 * line each and are one level deep, however deep they go: a row says how many are under it, and the panel of its session
 * shows those. One that waits for the person has a line here from any level, so that each request is one press away (T-0204).
 */
export function StartedRows(properties: StartedRowsProperties) {
	const { stops } = properties;
	const places = createPlaces(() => properties.rows);
	const lastPlace = computed(() => places().at(-1)?.session.identifier);
	const classes = () => startedRowsClasses();

	/** Whether the rows were drawn, so that one that comes now came by itself. */
	let isDrawn = false;

	effect(() => {
		isDrawn = true;
	});

	const label = () => {
		const count = properties.rows.length;
		const { title } = properties.parent;

		return count === 1
			? t("started.list.one", { title })
			: t("started.list.several", { count: formatCount(count), title });
	};

	const startedBy = (session: string) => {
		const by = properties.families.parents.get(session);

		return by === undefined || by === properties.parent.identifier ? undefined : properties.titleOf(by);
	};

	return (
		<If when={places().length > 0}>
			<View testID="startedRows" role="group" accessibilityLabel={label()} class={classes().base()}>
				<RailStart from={underArrow()} to={0} />
				<Each of={places()} key={({ session }) => session.identifier}>
					{(place) => {
						const { identifier } = place().session;

						return (
							<ClosingRoom isClosing={() => place().isLeaving}>
								<RailRow goesOn={[identifier !== lastPlace()]} middle={rowMiddle()} arrives={isDrawn}>
									<StartedRow
										session={place().session}
										family={properties.families.under.get(identifier)}
										startedBy={startedBy(identifier)}
										selected={identifier === properties.selected}
										holdsOpen={identifier === properties.holdsOpen}
										hasDraft={properties.hasDraft(identifier)}
										stop={startedStop(identifier)}
										stops={stops}
										onPress={() => properties.onSelect(identifier)}
										onStop={() => properties.onStop(identifier)}
										onSettling={(settling) => properties.onSettling(place().session, settling)}
										onDelete={() => properties.onDelete(identifier)}
									/>
								</RailRow>
							</ClosingRoom>
						);
					}}
				</Each>
			</View>
		</If>
	);
}

type ClosingRoomProperties = {
	isClosing: Accessor<boolean>;
	children: JSX.Element;
};

/** Closes over a row that goes. */
function ClosingRoom(properties: ClosingRoomProperties) {
	const { height: openPart } = createReveal(() => !properties.isClosing(), 1);

	/** Its height before it closes, because a title can have two lines on a phone. */
	const whole = signal(ROW_HEIGHT);

	return (
		<View
			class={properties.isClosing() ? startedRowsClasses().closing() : undefined}
			style={{ height: properties.isClosing() ? openPart() * whole() : undefined, opacity: openPart() }}
			onLayout={({ bounds }) => {
				if (!properties.isClosing()) whole.set(bounds.size.height);
			}}
		>
			{properties.children}
		</View>
	);
}
