import { Text } from "nsh";

import { formatCount } from "../../../sessions/format";
import { lineCountsClasses } from "./classes";

type LineCountsProperties = {
	added: number;
	removed: number;
};

/** The lines that a change added and removed. It says nothing of those that it has none of. */
export function LineCounts(properties: LineCountsProperties) {
	const classes = () => lineCountsClasses();

	return (
		<>
			<If when={properties.added > 0}>
				<Text class={classes().added()}>{`+${formatCount(properties.added)}`}</Text>
			</If>
			<If when={properties.removed > 0}>
				<Text class={classes().removed()}>{`−${formatCount(properties.removed)}`}</Text>
			</If>
		</>
	);
}
