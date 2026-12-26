import type { StartedCosts } from "../../started-costs";
import type { Usage } from "jade-client";
import type { HeaderItem } from "nsh";

import { View } from "nsh";
import { t } from "nsh/i18n";

import { describeUsage, filledPart, isAlmostFull } from "../../../sessions/usage";
import { LastingDialog } from "../../atoms/lasting-dialog";
import { ContextCard } from "../context-ring/card";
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

	return (
		<LastingDialog
			open={properties.open}
			animation="slide"
			presentation="pageSheet"
			detents={["medium", "large"]}
			grabber
			accessibilityLabel={t("context.card.title")}
			onOpenChange={({ open }) => {
				if (!open) properties.onClose();
			}}
		>
			<View class={classes().content()}>
				<ContextCard usage={properties.usage} started={properties.started} />
			</View>
		</LastingDialog>
	);
}
