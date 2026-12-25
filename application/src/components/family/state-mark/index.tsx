import type { Standing } from "../texts";

import { Icon } from "@jade/components/icon";
import { checkIcon, circleStopIcon } from "@jade/icons";
import { View } from "nsh";

import { stateMarkClasses } from "./classes";

type StateMarkProperties = {
	/** `resting` is a session that waits for those that it started. */
	standing: Standing | "resting";
};

/** The mark of a session as in the list, for the places that show those that it started. Whoever draws it says it in words. */
export function StateMark(properties: StateMarkProperties) {
	const classes = () => stateMarkClasses();
	const is = (standing: StateMarkProperties["standing"]) => properties.standing === standing;

	return (
		<View testID={`mark/${properties.standing}`} class={classes().base()}>
			<If when={is("waiting")}>
				<View class={classes().waiting()} />
			</If>
			<If when={is("working")}>
				<View class={classes().working()} />
			</If>
			<If when={is("resting")}>
				<View class={classes().resting()} />
			</If>
			<If when={is("stopped")}>
				<Icon glyph={circleStopIcon} size={14} class={classes().icon()} />
			</If>
			<If when={is("finished")}>
				<Icon glyph={checkIcon} size={14} class={classes().icon()} />
			</If>
		</View>
	);
}
