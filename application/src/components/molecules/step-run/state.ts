import type { StepRow } from "../../../sessions/step-rows";
import type { Step } from "../../../sessions/transcript";
import type { Description } from "../step/look";
import type { RunMoment } from "./mark";
import type { Accessor } from "nsh";

import { computed } from "nsh";

import { isOngoing, readStepRows, statusOf } from "../../../sessions/step-rows";
import { describeStep } from "../step/look";
import { createShownStep } from "./moment";

type Run = {
	steps: readonly Step[];
	folder?: string;
	isGrowing: boolean;
	waitsForPerson: boolean;
	first?: string;
};

/** What the parts of a run know of it. */
export type RunState = {
	rows: Accessor<readonly StepRow[]>;
	moment: Accessor<RunMoment>;
	isOpen: () => boolean;

	/** The step of a run that has only one line. */
	single: Accessor<Step | undefined>;

	/** The step of this moment: the one that the agent does, or the one that waits for the person. */
	now: Accessor<Step | undefined>;

	/** Whether a step is a thought that the agent writes now. */
	isWritten: (step: Step) => boolean;

	describe: (step: Step) => Description;
};

export function createRunState(run: Run): RunState {
	const rows = computed(() => readStepRows(run.steps));
	const single = computed(() => (rows().length === 1 ? rows()[0].step : undefined));

	const isWritten = (step: Step) => run.isGrowing && step.kind === "thinking" && step.key === run.steps.at(-1)?.key;

	const moment = computed((): RunMoment => {
		if (run.waitsForPerson) return "asking";

		return run.isGrowing ? "working" : "over";
	});

	const current = computed(() => {
		if (single()) return rows()[0];

		if (moment() === "over") return undefined;

		// A script stands for the tools that it runs, which come after it.
		return rows().findLast(({ step }) =>
			moment() === "asking" ? statusOf(step) === "pending" : isWritten(step) || isOngoing(step),
		);
	});

	const shownKey = createShownStep(current);

	const now = computed(() => {
		// A person who has to answer sees at once what for, and so does one who reads what a run did.
		if (moment() !== "working") return current()?.step;

		return rows().find(({ step }) => step.key === shownKey())?.step;
	});

	return {
		rows,
		moment,
		isOpen: () => run.first !== undefined,
		single,
		now,
		isWritten,
		describe: (step) => describeStep(step, run.folder, isWritten(step)),
	};
}
