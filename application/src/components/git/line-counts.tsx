import { Text, View } from "nsh";

import { formatCount } from "../../sessions/format";
import { lineCountsClasses } from "./classes";

type LineCountsProperties = { added: number; removed: number };

/** The lines that were added and removed, as in the list of the sessions. */
export function LineCounts(properties: LineCountsProperties) {
	const classes = () => lineCountsClasses();

	return (
		<View class={classes().base()}>
			<If when={properties.added > 0}>
				<Text class={classes().added()}>{`+${formatCount(properties.added)}`}</Text>
			</If>
			<If when={properties.removed > 0}>
				<Text class={classes().removed()}>{`−${formatCount(properties.removed)}`}</Text>
			</If>
		</View>
	);
}
