import type { JSX } from "nsh";

import { createMotion, View } from "nsh";

import { openingLineHeight } from "../../text-size";
import { railClasses } from "./classes";

/** How far each level goes in, which is the room of a mark, and where the rail stands in that, in points. */
const LEVEL = 22;
const RAIL = 6;

/** The part of an elbow that is round. */
const BEND = 7;

// better-motion: what comes every second or two only fades, in 150 ms at most.
const ARRIVING_MILLISECONDS = 150;

type RailStartProperties = {
	/** From where to where it goes, in points of the view around it. A negative one is over that view. */
	from: number;
	to: number;
};

/** The first part of a rail, from under the mark of what it belongs to down to the first row. */
export function RailStart(properties: RailStartProperties) {
	return (
		<View
			class={railClasses().line()}
			style={{ left: RAIL, top: properties.from, height: properties.to - properties.from }}
		/>
	);
}

/** The rail beside something that does not hang on it. */
export function RailPast() {
	return <View class={railClasses().line()} style={{ left: RAIL, top: 0, bottom: 0 }} />;
}

type RailRowProperties = {
	/**
	 * Whether the rail of each level goes on under the row, down to the level of the row itself. Without any, the row has the
	 * place of the first level and is on no rail.
	 */
	goesOn: readonly boolean[];

	/** The middle of the first line of the row, in points from its top. */
	middle?: number;

	/** Whether the row came by itself, and not with those around it. */
	arrives?: boolean;

	children: JSX.Element;
};

/** A row that hangs on a rail, at its level, with the rails that go past it. */
export function RailRow(properties: RailRowProperties) {
	const classes = () => railClasses();
	const depth = () => Math.max(0, properties.goesOn.length - 1);
	const middle = () => properties.middle ?? openingLineHeight() / 2;

	const motion = properties.arrives ? createMotion({ enter: "fadeIn", duration: ARRIVING_MILLISECONDS }) : undefined;

	return (
		<View style={motion?.style}>
			<Each of={properties.goesOn} key={(_, level) => level}>
				{(goesOn, level) => (
					<If when={goesOn()}>
						<View
							class={classes().line()}
							style={{
								left: level() * LEVEL + RAIL,
								// It goes on from where the elbow turns away, because two of them would be stronger in the same place.
								top: level() === depth() ? middle() - BEND : 0,
								bottom: 0,
							}}
						/>
					</If>
				)}
			</Each>
			<If when={properties.goesOn.length > 0}>
				<View class={classes().elbow()} style={{ left: depth() * LEVEL + RAIL, height: middle() }} />
			</If>
			<View style={{ marginLeft: (depth() + 1) * LEVEL }}>{properties.children}</View>
		</View>
	);
}
