import type { AgentName } from "../../../sessions/session";

import { Button } from "@jade/components/button";
import { Text, View } from "nsh";
import { t } from "nsh/i18n";

import { nameAgent } from "../../../sessions/agents";
import { formatCount } from "../../../sessions/format";
import { StateMark } from "../../atoms/state-mark";
import { restLineClasses } from "./classes";

type RestLineProperties = {
	agent: AgentName;

	/** How many sessions under it did not end, and how many of them can be stopped. */
	count: number;
	stoppable: number;

	/** Its queue is paused, so what they report does not wake it. */
	isPaused: boolean;

	/** Lets it hear the reports again. Without it, something else offers that already. */
	onContinue?: () => void;

	/** The host is away, so it takes nothing. */
	disabled: boolean;

	onStopAll: () => void;
};

/** Says at the end of a conversation that its agent waits for the sessions that it started, or that they go on without it. */
export function RestLine(properties: RestLineProperties) {
	const classes = () => restLineClasses();

	const text = () => {
		if (!properties.isPaused) return t("started.rests", { agent: nameAgent(properties.agent) });

		return properties.count === 1
			? t("started.oneGoesOn")
			: t("started.goOn", { count: formatCount(properties.count) });
	};

	const stopLabel = () =>
		properties.stoppable === 1
			? t("started.stopOther")
			: t("started.stopAllCount", { count: formatCount(properties.stoppable) });

	return (
		<View testID="restLine" class={classes().base()}>
			<StateMark standing="resting" />
			<Text class={classes().text()}>{text()}</Text>
			<View class={classes().buttons()}>
				<If when={properties.onContinue}>
					{(goOn) => <Button label={t("queue.continue")} disabled={properties.disabled} onPress={() => goOn()()} />}
				</If>
				<If when={properties.stoppable > 0}>
					<Button label={stopLabel()} disabled={properties.disabled} onPress={properties.onStopAll} />
				</If>
			</View>
		</View>
	);
}
