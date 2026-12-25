import type { StartedCosts } from "../../started-costs";
import type { Usage } from "jade-client";
import type { ViewRef } from "nsh";

import { IconButton } from "@jade/components/icon-button";
import { ProgressRing } from "@jade/components/progress-ring";
import { computed, signal } from "nsh";
import { Popover } from "nsh/base";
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

/**
 * How full the context of a session is, as a ring at the right end of its header. A press opens a card that says it in
 * words, with the cost. The ring is dashed when the agent does not say how much the context takes or holds.
 */
export function ContextRing(properties: ContextRingProperties) {
	let button: ViewRef | undefined;

	const isOpen = signal(false);
	const classes = () => contextRingClasses();
	const usage = () => properties.usage ?? {};
	const texts = computed(() => describeUsage(usage()));

	return (
		<If when={texts().length > 0}>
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
				trigger={
					<IconButton
						ref={(element) => (button = element)}
						testID="contextRing"
						label={t("context.show", { usage: texts().join(", ") })}
						hint={hintContext(usage())}
						expanded={isOpen()}
						tooltipAlign="end"
						class={classes().button()}
					>
						<ProgressRing part={filledPart(usage())} attention={isAlmostFull(usage())} />
					</IconButton>
				}
			>
				<ContextCard usage={usage()} started={properties.started} />
			</Popover>
		</If>
	);
}
