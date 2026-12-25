import type { Step } from "../../../sessions/transcript";

import { computed, Text, View } from "nsh";

import { formatCount } from "../../../sessions/format";
import { hasFailed, statusOf } from "../../../sessions/step-rows";
import { countLines } from "../step-details/lines";
import { stepOutcomeClasses } from "./classes";
import { stateOf } from "./look";

type StepOutcomeProperties = {
	step: Step;

	/** Whether the turn stands still until the person answers. */
	waitsForPerson: boolean;
};

/** What came of a step: the lines that it changed, and that it failed, was not done or waits for the person. */
export function StepOutcome(properties: StepOutcomeProperties) {
	const lines = computed(() => (properties.step.kind === "thinking" ? undefined : countLines(properties.step.changes)));
	const asks = () => properties.waitsForPerson && statusOf(properties.step) === "pending";
	const classes = () => stepOutcomeClasses({ hasFailed: hasFailed(properties.step), asks: asks() });

	return (
		<>
			<If when={lines()?.added}>{(count) => <Text class={classes().added()}>{`+${formatCount(count())}`}</Text>}</If>
			<If when={lines()?.removed}>
				{(count) => <Text class={classes().removed()}>{`−${formatCount(count())}`}</Text>}
			</If>
			<If when={asks()}>
				<View class={classes().dot()} />
			</If>
			<If when={stateOf(properties.step, properties.waitsForPerson)}>
				{(text) => <Text class={classes().state()}>{text()}</Text>}
			</If>
		</>
	);
}
