import type { StartedCosts } from "../../started-costs";
import type { Usage } from "jade-client";

import { computed, Text, View } from "nsh";
import { t } from "nsh/i18n";

import { formatCost } from "../../../sessions/format";
import {
	contextParts,
	describeContext,
	describeCost,
	describeEstimate,
	isAlmostFull,
	summarizeContext,
} from "../../../sessions/usage";
import { costLines } from "../../started-costs";
import { ContextParts } from "../context-parts";
import { contextCardClasses } from "./classes";

type ContextCardProperties = {
	usage: Usage;
	started?: StartedCosts;
};

/**
 * How full the context of a session is, what fills it, and what the session cost, with those that it started. What the
 * agent does not say is not there.
 */
export function ContextCard(properties: ContextCardProperties) {
	const parts = computed(() => contextParts(properties.usage));
	const classes = () => contextCardClasses({ hasParts: parts().length > 0 });

	return (
		<View testID="contextCard" class={classes().base()}>
			<If when={summarizeContext(properties.usage)}>
				{(summary) => (
					<View accessible accessibilityLabel={describeContext(properties.usage).join(", ")} class={classes().line()}>
						<Text class={classes().title()}>
							{t(isAlmostFull(properties.usage) ? "context.card.almostFull" : "context.card.title")}
						</Text>
						<Text class={classes().amount()}>{summary()}</Text>
					</View>
				)}
			</If>
			<If when={parts().length > 0}>
				<ContextParts parts={parts()} />
				<If when={describeEstimate(properties.usage)}>
					{(estimate) => <Text class={classes().estimate()}>{estimate()}</Text>}
				</If>
			</If>
			<If when={properties.usage.cost}>
				{(cost) => (
					<View accessible accessibilityLabel={describeCost(cost())} class={classes().cost()}>
						<Text class={classes().name()}>{t("context.card.cost")}</Text>
						<Text class={classes().amount()}>{formatCost(cost())}</Text>
					</View>
				)}
			</If>
			<Each
				of={properties.started ? costLines(properties.started, properties.usage.cost) : []}
				key={({ name }) => name}
			>
				{(line) => (
					<View accessible accessibilityLabel={`${line().name}, ${line().amount}`} class={classes().line()}>
						<Text class={line().isTotal ? classes().title() : classes().name()}>{line().name}</Text>
						<Text class={classes().amount()}>{line().amount}</Text>
					</View>
				)}
			</Each>
		</View>
	);
}
