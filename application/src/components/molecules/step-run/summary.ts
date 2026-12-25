import type { CommandPart } from "../../../sessions/command-parts";
import type { StepRow } from "../../../sessions/step-rows";
import type { Step } from "../../../sessions/transcript";

import { t } from "nsh/i18n";

import { formatCount } from "../../../sessions/format";
import { hasFailed, isScript, statusOf } from "../../../sessions/step-rows";
import { categoryOf, nameThought, partsOf } from "../step/look";

/** What a run did, in the order in which its sentence says it. */
const DEEDS = ["commands", "filesRead", "filesChanged", "searches", "tools", "agents"] as const;

type Deed = (typeof DEEDS)[number];

export type RunSummary = {
	/** A sentence, such as "Ran 6 commands, read 4 files". A run that only thought says for how long. */
	text: string;

	/** How many different things it did. */
	kinds: number;
};

export function summarizeRun(rows: readonly StepRow[]): RunSummary {
	const found = new Map<Deed, Set<string>>();

	for (const row of rows)
		for (const [deed, name] of deedsOf(row)) found.set(deed, (found.get(deed) ?? new Set()).add(name));

	const parts = DEEDS.flatMap((deed) => {
		const count = found.get(deed)?.size ?? 0;

		if (count === 0) return [];

		return count === 1 ? t(`stepRun.did.${deed}.one`) : t(`stepRun.did.${deed}.several`, { count: formatCount(count) });
	});

	if (parts.length > 0) return { text: capitalize(parts.join(", ")), kinds: parts.length };

	const milliseconds = rows.reduce(
		(sum, { step }) => sum + (step.kind === "thinking" ? (step.milliseconds ?? 0) : 0),
		0,
	);

	return { text: nameThought(milliseconds || undefined), kinds: 0 };
}

/** What a step did, each with what tells it from others like it. A file counts once, however often the agent reads it. */
function deedsOf({ step, count }: StepRow): [Deed, string][] {
	if (step.kind === "thinking") return [];

	const changed = step.changes.map(({ path }): [Deed, string] => ["filesChanged", path]);

	// What runs now is told by itself, and what waits or was not done is nothing that the agent did.
	if (step.kind === "change" || (statusOf(step) !== "completed" && !hasFailed(step))) return changed;

	const { identifier, locations } = step.call;

	/** One for each file that the call names, or one for the call itself. */
	const files = (deed: Deed) =>
		(locations.length > 0 ? locations : [identifier]).map((path): [Deed, string] => [deed, path]);

	switch (categoryOf(step.call)) {
		case "execute":
			return [["commands", identifier]];
		case "search":
			return [["searches", identifier]];
		case "read":
			return files("filesRead");
		case "edit":
		case "delete":
		case "move":
			return hasFailed(step) || changed.length > 0 ? changed : files("filesChanged");
		default:
			// Only a script and another agent run tools, and those say what a script did.
			if (count > 0) return isScript(step) ? changed : [["agents", identifier]];

			return hasFailed(step) ? changed : [...changed, ["tools", identifier]];
	}
}

/** What the agent does in a step now, in one or two words. */
export function describeNow(step: Step): string {
	if (step.kind === "thinking") return t("step.thinking");

	switch (step.kind === "change" ? "edit" : categoryOf(step.call)) {
		case "read":
			return t("step.read.now");
		case "edit":
		case "delete":
		case "move":
			return t("step.edit.now");
		case "runTools":
			return t("step.script.now");
		case "search":
			return t("stepRun.now.search");
		case "execute":
			return t("stepRun.now.execute");
		case "fetch":
			return t("stepRun.now.fetch");
		default:
			return t("stepRun.now.other");
	}
}

export function countFailures(count: number): string {
	return count === 1 ? t("stepRun.failed.one") : t("stepRun.failed.several", { count: formatCount(count) });
}

/** The programs that the commands of a run ran, those that ran most first. */
export function programsOf(rows: readonly StepRow[]): readonly CommandPart[] {
	const counts = new Map<string, number>();

	for (const { step } of rows) {
		const command = step.kind === "toolCall" ? step.call.command : undefined;

		for (const { kind, name } of command ? partsOf(command) : [])
			if (kind === "program") counts.set(name, (counts.get(name) ?? 0) + 1);
	}

	return [...counts].toSorted(([, one], [, other]) => other - one).map(([name]) => ({ kind: "program", name }));
}

function capitalize(text: string): string {
	return text.slice(0, 1).toLocaleUpperCase(t("language")) + text.slice(1);
}
