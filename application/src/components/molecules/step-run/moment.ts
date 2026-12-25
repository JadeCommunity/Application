import type { StepRow } from "../../../sessions/step-rows";
import type { Accessor } from "nsh";

import { cleanup, effect, signal, untracked } from "nsh";

import { isOngoing, isScript } from "../../../sessions/step-rows";
import { WAITING_MILLISECONDS } from "../step/waiting";

/** How long a step stays on the line, so that one that takes no time can be read. */
const LEAST_MILLISECONDS = 400;

/** How long the last step stays after its end, while the agent decides on the next one. */
const LAST_MILLISECONDS = 1500;

/**
 * The key of the step that the line of a run shows: the one that runs, or the last one for a short time after it, so that
 * nothing flashes between two of them. A script waits for its first tool, which then stands for it.
 */
export function createShownStep(current: Accessor<StepRow | undefined>): Accessor<string | undefined> {
	const start = untracked(current);
	const shown = signal(start && !waitsForTool(start) ? start.step.key : undefined);
	let shownAt = start ? Date.now() : 0;

	effect(() => {
		const row = current();
		const next = row?.step.key;

		if (next === untracked(shown)) return;

		const least = shownAt + (next === undefined ? LAST_MILLISECONDS : LEAST_MILLISECONDS) - Date.now();
		const waiting = row && waitsForTool(row) ? WAITING_MILLISECONDS : 0;

		const timer = setTimeout(
			() => {
				shownAt = Date.now();
				shown.set(next);
			},
			Math.max(0, least, waiting),
		);

		cleanup(() => clearTimeout(timer));
	});

	return shown;
}

/** Whether a row is a script that runs and has not called a tool yet. */
function waitsForTool({ step, count }: StepRow): boolean {
	return count === 0 && isScript(step) && isOngoing(step);
}
