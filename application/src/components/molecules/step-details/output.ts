import type { Step } from "../../../sessions/transcript";

import { textOf } from "../../../sessions/transcript";

/** The output of a tool. That of an edit only says that it was done, which its changes show. */
export function readOutput(step: Step): string {
	if (step.kind !== "toolCall") return "";

	const { status, content } = step.call;

	if (step.changes.length > 0 && status === "completed") return "";

	return content.map(textOf).join("\n").trimEnd();
}

/** Whether a step holds something to open: a thought, changes, or an output, which a tool can lack or not have yet. */
export function hasDetails(step: Step): boolean {
	return step.kind === "thinking" || step.changes.length > 0 || readOutput(step) !== "";
}
