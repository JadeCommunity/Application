import type { Step } from "./transcript";
import type { ToolCall } from "jade-client";

/** A step on a line of its own in the tree of a run. */
export type StepRow = {
	step: Step;

	/** How many others it stands in, and how many steps ran in it. */
	depth: number;
	count: number;
};

/** A line that shows, with the levels whose rail goes on under it. */
export type Branch = StepRow & { goesOn: readonly boolean[] };

/** An opened run of up to this many lines shows all of them, and a longer one its last ones. */
const WHOLE_RUN = 12;
const LAST_ROWS = 8;

/** How many lines before them a press brings, and how many of the first ones come with those instead of alone. */
const EARLIER_ROWS = 30;
const FEW_ROWS = 10;

/** How many failed steps show out of those that are away. */
const LAST_FAILURES = 3;

type Node = { step: Step; children: Node[] };

/**
 * The lines of a run, by what the steps ran in, to any depth. A script that ran one tool gives its line to that tool,
 * because a level for one step says nothing.
 */
export function readStepRows(steps: readonly Step[]): StepRow[] {
	const nodes = new Map<string, Node>();
	const roots: Node[] = [];

	for (const step of steps) {
		const node: Node = { step, children: [] };
		const parent = step.kind === "toolCall" && step.call.parent ? nodes.get(step.call.parent) : undefined;

		(parent?.children ?? roots).push(node);

		if (step.kind === "toolCall") nodes.set(step.call.identifier, node);
	}

	const toRows = ({ step, children }: Node, depth: number): StepRow[] => {
		if (children.length === 1 && isScriptAlone(step, children[0].step)) return toRows(children[0], depth);

		return [{ step, depth, count: children.length }, ...children.flatMap((child) => toRows(child, depth + 1))];
	};

	return roots.flatMap((node) => toRows(node, 0));
}

/** Whether a script says nothing that its only tool does not. One that failed by itself does, and one that changed a file. */
function isScriptAlone(script: Step, tool: Step): boolean {
	return isScript(script) && script.changes.length === 0 && (!hasFailed(script) || hasFailed(tool));
}

type CallStep = Extract<Step, { kind: "toolCall" }>;

/** Whether a step only runs other tools, as a script of Pi does. */
export function isScript(step: Step): step is CallStep {
	return step.kind === "toolCall" && step.call.category === "runTools";
}

export function statusOf(step: Step): ToolCall["status"] | undefined {
	return step.kind === "toolCall" ? step.call.status : undefined;
}

export function hasFailed(step: Step): boolean {
	return statusOf(step) === "failed";
}

/** Whether a tool runs now, or waits to. A thought says that by its place in the run. */
export function isOngoing(step: Step): boolean {
	const status = statusOf(step);

	return status === "running" || status === "pending";
}

/**
 * The key of the first line that shows as the person opens a run. The last lines begin with all of a script or a subagent
 * while there is room for it.
 */
export function startOf(rows: readonly StepRow[]): string {
	if (rows.length <= WHOLE_RUN) return rows[0].step.key;

	const start = rows.length - LAST_ROWS;
	const whole = rows.findLastIndex(({ depth }, index) => index <= start && depth === 0);

	return rows[rows.length - whole <= WHOLE_RUN ? whole : start].step.key;
}

/** The key of the first line after a press brings earlier ones in than `first`. */
export function startBefore(rows: readonly StepRow[], first: string): string {
	const start = indexOf(rows, first) - EARLIER_ROWS;

	return rows[start > FEW_ROWS ? start : 0].step.key;
}

/** The place of the line with that key. A script can give its line to a tool, and then it was the first one. */
function indexOf(rows: readonly StepRow[], key: string): number {
	return Math.max(
		0,
		rows.findIndex(({ step }) => step.key === key),
	);
}

/** The lines of an opened run from `first` on, with what they stand in and with the last failures before them. */
export function readBranches(rows: readonly StepRow[], first: string): Branch[] {
	const start = indexOf(rows, first);
	const failures = rows.slice(0, start).filter(({ step }) => hasFailed(step));
	const shown = new Set([...failures.slice(-LAST_FAILURES), ...rows.slice(start)]);

	/** The last line of each depth so far, which is what a deeper one stands in. */
	const holders: StepRow[] = [];

	for (const row of rows) {
		holders.splice(row.depth, holders.length, row);

		if (shown.has(row)) for (const holder of holders) shown.add(holder);
	}

	return connect(rows.filter((row) => shown.has(row)));
}

/** Finds where the rails go on. That of a level ends at its last line, and at the first one of a level over it. */
function connect(rows: readonly StepRow[]): Branch[] {
	const goesOn: boolean[] = [];

	return rows
		.toReversed()
		.map((row) => {
			// Under this line the deeper levels are over.
			goesOn.length = row.depth + 1;

			const branch = { ...row, goesOn: Array.from(goesOn, Boolean) };
			goesOn[row.depth] = true;

			return branch;
		})
		.toReversed();
}
