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

/** What fills the context of a session: a bar of the tokens in use, broken into its parts, and a row for each part. */
export function ContextParts(properties: ContextPartsProperties) {
	return (
		<View class={contextPartsClasses().base()}>
			<ContextBar parts={properties.parts} />
			<View>
				<Each of={properties.parts} key={(part) => part.key}>
					{(part) => <Row part={part()} />}
				</Each>
			</View>
		</View>
	);
}

/** The tokens in use, broken into the parts. Screen readers skip it, because the rows beside it say all of it. */
export function ContextBar(properties: ContextPartsProperties) {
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
		<View ref={(element) => (bar = element)} testID="contextBar" accessibilityElementsHidden class={classes().bar()}>
			<Each of={properties.parts} key={(part) => part.key}>
				{(part) => <Segment part={part()} tokens={reduceMotion() ? part().tokens : (drawn().get(part().key) ?? 0)} />}
			</Each>
		</View>
	);
}
