import type { HostUsage } from "jade-client";

import { Text, View } from "nsh";
import { t } from "nsh/i18n";

import { formatCost } from "../../../sessions/format";
import { describeContext, describeCost, isAlmostFull, summarizeContext } from "../../../sessions/usage";
import { contextCardClasses } from "./classes";

type ContextCardProperties = {
	usage: HostUsage;
};

/** How full the context of a session is and what the session cost, each on a line. What the agent does not say has none. */
export function ContextCard(properties: ContextCardProperties) {
	const classes = () => contextCardClasses();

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
			<If when={properties.usage.cost}>
				{(cost) => (
					<View accessible accessibilityLabel={describeCost(cost())} class={classes().line()}>
						<Text class={classes().name()}>{t("context.card.cost")}</Text>
						<Text class={classes().amount()}>{formatCost(cost())}</Text>
					</View>
				)}
			</If>
		</View>
	);
}
