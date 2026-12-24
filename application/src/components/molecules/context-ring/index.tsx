import type { HostUsage } from "jade-client";

import { ProgressRing } from "@jade/components/progress-ring";
import { Tooltip } from "@jade/components/tooltip";
import { computed, View } from "nsh";

import { describeUsage, filledPart, isAlmostFull } from "../../../sessions/usage";
import { contextRingClasses } from "./classes";

type ContextRingProperties = {
	/** What the agent says about the context and the cost of the session. Without any of it there is no ring. */
	usage?: HostUsage;
};

/**
 * How full the context of a session is, as a ring at the right end of its header. Its tooltip says it in words, with the
 * cost. The ring is dashed when the agent does not say how much the context takes or holds.
 */
export function ContextRing(properties: ContextRingProperties) {
	const classes = () => contextRingClasses();
	const usage = () => properties.usage ?? {};
	const texts = computed(() => describeUsage(usage()));

	return (
		<If when={texts().length > 0}>
			<View
				testID="contextRing"
				accessible
				role="image"
				accessibilityLabel={texts().join(", ")}
				tooltip={<Tooltip label={texts().join("\n")} align="end" />}
				class={classes().base()}
			>
				<ProgressRing part={filledPart(usage())} attention={isAlmostFull(usage())} />
			</View>
		</If>
	);
}
