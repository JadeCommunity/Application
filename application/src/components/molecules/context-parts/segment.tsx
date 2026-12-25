import type { ContextPart } from "../../../sessions/usage";

import { SingleLine } from "@jade/components/single-line";
import { signal, View } from "nsh";

import { contextPartsClasses } from "./classes";

type SegmentProperties = {
	part: ContextPart;

	/** The tokens that it is drawn with, which come to those of the part. */
	tokens: number;
};

/** A part in the bar, as wide as its tokens are of all, with its name when that fits whole. */
export function Segment(properties: SegmentProperties) {
	const isCut = signal(true);
	const classes = () => contextPartsClasses({ kind: properties.part.kind, isCut: isCut() });

	return (
		<View testID="contextSegment" class={classes().segment()} style={{ flexGrow: properties.tokens }}>
			<SingleLine
				text={properties.part.name}
				class={classes().segmentName()}
				onCutChange={(nextIsCut) => isCut.set(nextIsCut)}
			/>
		</View>
	);
}
