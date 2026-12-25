import type { Chosen, Step, StepForm } from "../../../sessions/transcript";
import type { ViewRef } from "nsh";

import { batch, signal, View } from "nsh";

import { startOf } from "../../../sessions/step-rows";
import { stepRunClasses } from "./classes";
import { RunExcerpt } from "./excerpt";
import { RunLine } from "./line";
import { createRunState } from "./state";
import { StepTree } from "./tree";

type StepRunProperties = {
	steps: readonly Step[];

	/** The folder of the project of the session. */
	folder?: string;

	/** Whether the agent works on it now, so that a thought at its end is one that it still writes. */
	isGrowing: boolean;

	/** Whether the turn stands still at the end of the run until the person answers. */
	waitsForPerson: boolean;

	/** What the person chose for the steps. */
	chosen: Chosen;
	onChoose: (key: string, form: StepForm | undefined) => void;

	/** The key of the first step that shows, when the person opened the run. */
	first?: string;
	onOpen: (first: string | undefined) => void;

	/** The focus came to a line of the run. */
	onReach: (line: ViewRef) => void;
};

/**
 * What the agent did between two messages, on one line that lives while the agent works. It opens as a tree with a line for
 * each step, and stays over that. A run of one step is that step.
 */
export function StepRun(properties: StepRunProperties) {
	const run = createRunState(properties);
	const isLineCut = signal(false);

	const toggle = () => {
		const alone = run.single();
		const wasOpen = run.isOpen();

		batch(() => {
			// The step stays open on a line of its own when others follow it.
			if (alone) properties.onChoose(alone.key, wasOpen ? "closed" : "whole");

			properties.onOpen(wasOpen ? undefined : startOf(run.rows()));
		});
	};

	return (
		<View class={stepRunClasses().base()}>
			<RunLine run={run} onPress={toggle} onReach={properties.onReach} onCutChange={(cut) => isLineCut.set(cut)} />
			<StepTree
				rows={run.rows()}
				first={properties.first}
				isLineCut={isLineCut()}
				folder={properties.folder}
				isWritten={run.isWritten}
				waitsForPerson={properties.waitsForPerson}
				chosen={properties.chosen}
				onChoose={properties.onChoose}
				onOpen={properties.onOpen}
				onReach={properties.onReach}
				excerpt={
					<RunExcerpt
						steps={properties.steps}
						isGrowing={properties.isGrowing}
						isRunOpen={run.isOpen()}
						chosen={properties.chosen}
						onChoose={properties.onChoose}
					/>
				}
			/>
		</View>
	);
}
