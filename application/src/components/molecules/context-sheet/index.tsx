import type { StartedCosts } from "../../started-costs";
import type { Usage } from "jade-client";
import type { HeaderItem } from "nsh";

import { SegmentedList, SegmentedListItem } from "@jade/components/segmented-list";
import { computed, Text, View } from "nsh";
import { createNavStack, NavStack } from "nsh/base";
import { t } from "nsh/i18n";

import { formatCost, formatPreciseCount, formatShare } from "../../../sessions/format";
import {
	contextParts,
	describeContext,
	describeCost,
	describeEstimate,
	describePart,
	describeUsage,
	filledPart,
	isAlmostFull,
	summarizeContext,
} from "../../../sessions/usage";
import { LastingDialog } from "../../atoms/lasting-dialog";
import { costLines } from "../../started-costs";
import { ContextBar } from "../context-parts";
import { contextPartsClasses } from "../context-parts/classes";
import { SheetPage } from "../sheet-page";
import { contextSheetClasses } from "./classes";

/** The gauges of SF Symbols, each with the part from which on it stands for a context. */
const GAUGES = [
	{ from: 0.8, symbol: "gauge.with.dots.needle.100percent" },
	{ from: 0.585, symbol: "gauge.with.dots.needle.67percent" },
	{ from: 0.415, symbol: "gauge.with.dots.needle.50percent" },
	{ from: 0.165, symbol: "gauge.with.dots.needle.33percent" },
	{ from: 0, symbol: "gauge.with.dots.needle.0percent" },
];

/**
 * The button of a phone's header for the context of a session. A button of the system takes no drawing of ours, so its
 * gauge has five steps, and a dot once the context is almost full. A screen reader says the numbers. It is disabled while
 * the agent says nothing.
 */
export function contextItem(usage: Usage, onPress: () => void): HeaderItem {
	const texts = describeUsage(usage);
	const part = filledPart(usage) ?? 0;

	return {
		key: "context",
		symbol: GAUGES.find(({ from }) => part >= from)?.symbol ?? GAUGES[0].symbol,
		label: texts.length > 0 ? t("context.show", { usage: texts.join(", ") }) : t("context.unknown"),
		badge: isAlmostFull(usage) ? "" : undefined,
		disabled: texts.length === 0,
		onPress,
	};
}

type ContextSheetProperties = {
	open: boolean;
	usage: Usage;

	/** How many sessions come from it, and what they cost together. */
	started?: StartedCosts;

	onClose: () => void;
};

/** What fills the context of a session and what it cost, in a sheet of the system over half of the screen. */
export function ContextSheet(properties: ContextSheetProperties) {
	const classes = () => contextSheetClasses();
	const parts = computed(() => contextParts(properties.usage));
	const title = () => t(isAlmostFull(properties.usage) ? "context.card.almostFull" : "context.card.title");

	const costs = () => (properties.started ? costLines(properties.started, properties.usage.cost) : []);

	return (
		<LastingDialog
			open={properties.open}
			animation="slide"
			presentation="pageSheet"
			detents={["medium", "large"]}
			accessibilityLabel={title()}
			class={classes().base()}
			onOpenChange={({ open }) => {
				if (!open) properties.onClose();
			}}
		>
			<NavStack state={createNavStack(["context"])} class={classes().base()}>
				{() => (
					<SheetPage title={title()} closeLabel={t("context.close")} onClose={properties.onClose}>
						<If when={summarizeContext(properties.usage)}>
							{(summary) => (
								<View class={classes().group()}>
									<SegmentedList>
										<SegmentedListItem title={summary()} label={describeContext(properties.usage).join(", ")}>
											<If when={parts().length > 0}>
												<ContextBar parts={parts()} />
											</If>
										</SegmentedListItem>
										<Each of={parts()} key={(part) => part.key}>
											{(part) => (
												<SegmentedListItem
													title={part().name}
													value={`${formatPreciseCount(part().tokens)} · ${formatShare(part().share)}`}
													label={describePart(part())}
													leading={
														<View
															class={classes().mark({ class: contextPartsClasses({ kind: part().kind }).mark() })}
														/>
													}
												/>
											)}
										</Each>
									</SegmentedList>
									<If when={parts().length > 0 ? describeEstimate(properties.usage) : undefined}>
										{(estimate) => <Text class={classes().note()}>{estimate()}</Text>}
									</If>
								</View>
							)}
						</If>
						<If when={properties.usage.cost !== undefined || costs().length > 0}>
							<SegmentedList>
								<If when={properties.usage.cost}>
									{(cost) => (
										<SegmentedListItem
											title={t("context.card.cost")}
											value={formatCost(cost())}
											label={describeCost(cost())}
										/>
									)}
								</If>
								<Each of={costs()} key={({ name }) => name}>
									{(line) => (
										<SegmentedListItem
											title={line().name}
											value={line().amount}
											label={`${line().name}, ${line().amount}`}
										/>
									)}
								</Each>
							</SegmentedList>
						</If>
					</SheetPage>
				)}
			</NavStack>
		</LastingDialog>
	);
}
