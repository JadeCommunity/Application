import type { CostLine } from "../../started-costs";

import { Text, View } from "nsh";

import { startedPanelClasses } from "./classes";

type CostsProperties = {
	lines: readonly CostLine[];
};

/** What the sessions under the open one cost, and all of it with that one, at the end of the panel. */
export function Costs(properties: CostsProperties) {
	const classes = () => startedPanelClasses();

	return (
		<View testID="startedCosts" class={classes().costs()}>
			<Each of={properties.lines} key={(_, index) => String(index)}>
				{(line) => (
					<View accessible accessibilityLabel={`${line().name}, ${line().amount}`} class={classes().cost()}>
						<Text class={line().isTotal ? classes().costTotal() : classes().costName()}>{line().name}</Text>
						<Text class={classes().amount()}>{line().amount}</Text>
					</View>
				)}
			</Each>
		</View>
	);
}
