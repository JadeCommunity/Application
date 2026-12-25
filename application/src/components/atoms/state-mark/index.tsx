import { View } from "nsh";

import { stateMarkClasses } from "./classes";

/** What a session does. One that is \`resting\` goes on when a session that it started reports. */
export type Standing = "waiting" | "working" | "resting";

type StateMarkProperties = {
	standing: Standing;
};

/** The mark of a session that did not end. Whoever draws it also says it in words. */
export function StateMark(properties: StateMarkProperties) {
	const classes = () => stateMarkClasses();

	return (
		<View class={classes().base()}>
			<View testID={`${properties.standing}Mark`} class={classes()[properties.standing]()} />
		</View>
	);
}
