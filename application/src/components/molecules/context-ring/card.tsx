import type { Usage } from "jade-client";

import { computed, Text, View } from "nsh";
import { t } from "nsh/i18n";

import { formatCost, formatCount } from "../../../sessions/format";
import {
	contextParts,
	describeContext,
	describeCost,
	describeEstimate,
	isAlmostFull,
	summarizeContext,
} from "../../../sessions/usage";
import { ContextParts } from "../context-parts";
import { contextCardClasses } from "./classes";

type ContextCardProperties = {
	usage: Usage;
	started?: { count: number; cost: number };
};

const dollars = (amount: number) => formatCost({ amount, currency: "USD" });

/**
 * How full the context of a session is, what fills it, and what the session cost. What the agent does not say is not
 * there.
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
			<If when={properties.started}>
				{(started) => (
					<>
						<View class={classes().line()}>
							<Text class={classes().name()}>
								{started().count === 1
									? t("family.panel.ofOne")
									: t("family.panel.ofFamily", { count: formatCount(started().count) })}
							</Text>
							<Text class={classes().amount()}>{dollars(started().cost)}</Text>
						</View>
						<View class={classes().line()}>
							<Text class={classes().title()}>{t("family.panel.all")}</Text>
							<Text class={classes().amount()}>{dollars(started().cost + (properties.usage.cost?.amount ?? 0))}</Text>
						</View>
					</>
				)}
			</If>
		</View>
	);
}
