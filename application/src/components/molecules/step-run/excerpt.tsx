import type { Chosen, Step, StepForm } from "../../../sessions/transcript";

import { computed } from "nsh";

import { ThoughtExcerpt } from "../thought-excerpt";
import { createShowing } from "../thought-excerpt/showing";

type RunExcerptProperties = {
	steps: readonly Step[];

	/** Whether the agent works on the run now. */
	isGrowing: boolean;

	/** Whether the run shows a line for each step, so that a thought that is over has its text there. */
	isRunOpen: boolean;

	chosen: Chosen;
	onChoose: (key: string, form: StepForm | undefined) => void;
};

/** The thought whose last lines a run shows: the one that the person scrolls in, or the last one. */
export function excerptedThought(steps: readonly Step[], chosen: Chosen) {
	const thoughts = steps.filter((step) => step.kind === "thinking");

	return thoughts.findLast(({ key }) => chosen.get(key) === "excerpt") ?? thoughts.at(-1);
}

/** The last lines of the thought that the agent writes. The thoughts of a run follow each other in the same room. */
export function RunExcerpt(properties: RunExcerptProperties) {
	const thought = computed(() => excerptedThought(properties.steps, properties.chosen));
	const key = computed(() => thought()?.key);
	const text = computed(() => thought()?.text ?? "");
	const isWritten = computed(
		() => properties.isGrowing && key() !== undefined && key() === properties.steps.at(-1)?.key,
	);

	const shows = createShowing({ key, text, isWritten, lingers: () => properties.isGrowing && !properties.isRunOpen });

	const isOpen = () => {
		const form = properties.chosen.get(key() ?? "");

		return form === undefined ? shows() : form === "excerpt";
	};

	return (
		<ThoughtExcerpt
			text={text()}
			open={isOpen()}
			isWritten={isWritten()}
			onHoldChange={(isHeld) => properties.onChoose(key() ?? "", isHeld ? "excerpt" : undefined)}
		/>
	);
}
