import type { ContextPart } from "../../../sessions/usage";

import { SingleLine } from "@jade/components/single-line";
import { Tooltip } from "@jade/components/tooltip";
import { signal, Text, View } from "nsh";

import { formatPreciseCount, formatShare } from "../../../sessions/format";
import { describePart } from "../../../sessions/usage";
import { contextPartsClasses } from "./classes";

type RowProperties = {
	part: ContextPart;
};

/** A part with its name, its tokens and its share of what is in use. The mark has its color in the bar. */
export function Row(properties: RowProperties) {
	const isCut = signal(false);
	const classes = () => contextPartsClasses({ kind: properties.part.kind });

	return (
		<View
			accessible
			accessibilityLabel={describePart(properties.part)}
			tooltip={<Tooltip label={properties.part.name} align="start" disabled={!isCut()} class={classes().whole()} />}
			class={classes().row()}
		>
			<View class={classes().mark()} />
			<SingleLine
				text={properties.part.name}
				class={classes().name()}
				onCutChange={(nextIsCut) => isCut.set(nextIsCut)}
			/>
			<Text class={classes().tokens()}>{formatPreciseCount(properties.part.tokens)}</Text>
			<Text class={classes().share()}>{formatShare(properties.part.share)}</Text>
		</View>
	);
}
