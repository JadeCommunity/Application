import type { Glyph } from "@jade/icons";

import { Icon } from "@jade/components/icon";
import { View } from "nsh";

import { runMarkClasses } from "./classes";

/** What a run does as a whole: the agent works on it, it waits for the person, or it is over. */
export type RunMoment = "working" | "asking" | "over";

type RunMarkProperties = {
	moment: RunMoment;

	/** What stands there once the run is over. */
	glyph: Glyph;
};

/** The mark at the start of a run. Only one that the agent works on has the accent. */
export function RunMark(properties: RunMarkProperties) {
	const classes = () => runMarkClasses();

	return (
		<View class={classes().base()}>
			<If when={properties.moment === "working"}>
				<View testID="workingMark" class={classes().working()} />
			</If>
			<If when={properties.moment === "asking"}>
				<View class={classes().asking()} />
			</If>
			<If when={properties.moment === "over"}>
				<Icon glyph={properties.glyph} size={14} class={classes().icon()} />
			</If>
		</View>
	);
}
