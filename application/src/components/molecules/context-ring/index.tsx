import type { StartedCosts } from "../../started-costs";
import type { Usage } from "jade-client";
import type { ViewRef } from "nsh";

import { IconButton } from "@jade/components/icon-button";
import { ProgressRing } from "@jade/components/progress-ring";
import { computed, platform, signal, View } from "nsh";
import { Dialog, Popover } from "nsh/base";
import { t } from "nsh/i18n";

import { describeUsage, filledPart, hintContext, isAlmostFull } from "../../../sessions/usage";
import { PICKER_MARGIN } from "../../picker-room";
import { ContextCard } from "./card";
import { contextRingClasses } from "./classes";

type ContextRingProperties = {
	/** What the agent says about the context and the cost of the session. Without any of it there is no ring. */
	usage?: Usage;

	/** How many sessions come from it, and what they cost together. */
	started?: StartedCosts;
};

/** Each form has a usage that says something. */
type FormProperties = ContextRingProperties & { usage: Usage };

/**
 * How full the context of a session is, as a ring at the right end of its header. A press opens a card that says it in
 * words, with the cost. The ring is dashed when the agent does not say how much the context takes or holds.
 */
export function ContextRing(properties: ContextRingProperties) {
	const usage = () => properties.usage ?? {};
	const isTold = computed(() => describeUsage(usage()).length > 0);
	const Form = platform.desktop ? RingWithCard : RingWithSheet;

	return (
		<If when={isTold()}>
			<Form usage={usage()} started={properties.started} />
		</If>
	);
}

type RingProperties = {
	usage: Usage;

	/** Whether the card is open. */
	expanded: boolean;

	ref?: (element: ViewRef) => void;

	/** The trigger of a popover has none, because the popover hears its presses. */
	onPress?: () => void;
};

function Ring(properties: RingProperties) {
	const classes = () => contextRingClasses();

	return (
		<IconButton
			ref={properties.ref}
			testID="contextRing"
			label={t("context.show", { usage: describeUsage(properties.usage).join(", ") })}
			hint={hintContext(properties.usage)}
			expanded={properties.expanded}
			tooltipAlign="end"
			class={classes().button()}
			onPress={properties.onPress}
		>
			<ProgressRing part={filledPart(properties.usage)} attention={isAlmostFull(properties.usage)} />
		</IconButton>
	);
}

/** On a desktop the card opens under the ring. */
function RingWithCard(properties: FormProperties) {
	let button: ViewRef | undefined;

	const isOpen = signal(false);
	const classes = () => contextRingClasses();

	return (
		<Popover
			placement="bottom"
			align="end"
			// Past the line under the header, which would run into the edge of the card.
			offset={10}
			margin={PICKER_MARGIN}
			popupClass={classes().popup()}
			popupEndingClass={classes().popupEnding()}
			// A press of the pointer on a button leaves the keyboard nowhere. After one elsewhere it is where that went.
			onOpenChange={({ open, reason }) => {
				isOpen.set(open);

				if (reason !== "pressOutside") button?.focus();
			}}
			trigger={<Ring ref={(element) => (button = element)} usage={properties.usage} expanded={isOpen()} />}
		>
			<ContextCard usage={properties.usage} started={properties.started} />
		</Popover>
	);
}

/** On a phone the card is in a sheet of the system. NSH 0.11.0 puts a popover of a system's header at the top left. */
function RingWithSheet(properties: FormProperties) {
	const isOpen = signal(false);
	const classes = () => contextRingClasses();

	return (
		<>
			<Ring usage={properties.usage} expanded={isOpen()} onPress={() => isOpen.set(true)} />
			<Dialog
				open={isOpen()}
				animation="slide"
				presentation="pageSheet"
				detents={["medium", "large"]}
				grabber
				accessibilityLabel={t("context.card.title")}
				class={classes().sheet()}
				onOpenChange={({ open }) => isOpen.set(open)}
			>
				<View class={classes().sheetContent()}>
					<ContextCard usage={properties.usage} started={properties.started} />
				</View>
			</Dialog>
		</>
	);
}
