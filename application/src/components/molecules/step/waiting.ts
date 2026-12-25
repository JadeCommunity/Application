import type { Step } from "../../../sessions/transcript";
import type { Accessor } from "nsh";

import { cleanup, computed, signal, untracked } from "nsh";

/** How long a call that runs other tools waits for the first of them before it shows. */
export const WAITING_MILLISECONDS = 1000;

/**
 * Says whether the line of a step stays blank for now. A call that only runs other tools loses its line to the first of
 * them, which often comes at once, so what it does would flash. Its line has its room from the start, so nothing moves.
 */
export function createWaiting(step: Accessor<Step>): Accessor<boolean> {
	const isOver = signal(false);
	const waits = computed(() => !isOver() && canLoseLine(step()));

	if (untracked(waits)) {
		const timer = setTimeout(() => isOver.set(true), WAITING_MILLISECONDS);
		cleanup(() => clearTimeout(timer));
	}

	return waits;
}

function canLoseLine(step: Step): boolean {
	if (step.kind !== "toolCall" || step.call.category !== "runTools") return false;

	return step.call.status === "pending" || step.call.status === "running";
}
