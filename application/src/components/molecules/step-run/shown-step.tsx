import type { Description } from "../step/look";

import { createMotion, View } from "nsh";

import { StepWords } from "../step/words";
import { stepRunClasses } from "./classes";

// better-motion: a text that takes the place of another one comes from 4 points away. It comes often, so it is short.
const SWAP_MILLISECONDS = 150;
const SWAP_DISTANCE = 4;

/** The last text is gone at once, so the next one is never away. */
const SWAP_OPACITY = 0.4;

type ShownStepProperties = {
	description: Description;

	/** Whether the agent does it now. */
	isOngoing: boolean;

	/** Whether an icon stands before it. */
	hasIcon: boolean;

	/** Tells whether the line cuts it. */
	onCutChange: (isCut: boolean) => void;
};

/** The step of this moment on the line of a run. It comes in at the place of the last one. */
export function ShownStep(properties: ShownStepProperties) {
	const motion = createMotion({
		enter: { keyframes: { opacity: [SWAP_OPACITY, 1], translateY: [SWAP_DISTANCE, 0] } },
		duration: SWAP_MILLISECONDS,
		easing: "easeOut",
	});

	return (
		<View testID="shownStep" class={stepRunClasses().shown()} style={motion.style}>
			<StepWords {...properties} />
		</View>
	);
}
