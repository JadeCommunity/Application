import type { ContextPart } from "../../../sessions/usage";
import type { LayoutAnimationAnimation, ViewRef } from "nsh";

import { cleanup, effect, reduceMotion, signal, untracked, View } from "nsh";

import { contextPartsClasses } from "./classes";
import { Row } from "./row";
import { Segment } from "./segment";

/** As the ring that the card opens from, which follows the same numbers. */
const FOLLOWING: LayoutAnimationAnimation = { type: "easeOut", duration: 400 };

type ContextPartsProperties = {
	parts: readonly ContextPart[];
};

/**
 * What fills the context of a session: a bar of the tokens in use, broken into its parts, and a row for each part. Screen
 * readers skip the bar, because the rows say all of it.
 */
export function ContextParts(properties: ContextPartsProperties) {
	let bar: ViewRef | undefined;

	const classes = () => contextPartsClasses();
	const tokensByKey = () => new Map(properties.parts.map(({ key, tokens }) => [key, tokens]));
	const drawn = signal<ReadonlyMap<string, number>>(untracked(tokensByKey));

	// The bar moves one frame after the rows changed. With a new part the card gets higher, and NSH would move its edge along
	// with the bar and leave it cut.
	effect(() => {
		const next = tokensByKey();

		const frame = requestAnimationFrame(() => {
			if (!reduceMotion()) bar?.animateLayout(FOLLOWING);

			drawn.set(next);
		});

		cleanup(() => cancelAnimationFrame(frame));
	});

	return (
		<View class={classes().base()}>
			<View ref={(element) => (bar = element)} testID="contextBar" accessibilityElementsHidden class={classes().bar()}>
				<Each of={properties.parts} key={(part) => part.key}>
					{(part) => <Segment part={part()} tokens={reduceMotion() ? part().tokens : (drawn().get(part().key) ?? 0)} />}
				</Each>
			</View>
			<View>
				<Each of={properties.parts} key={(part) => part.key}>
					{(part) => <Row part={part()} />}
				</Each>
			</View>
		</View>
	);
}
