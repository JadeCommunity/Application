import type { ToldChanges } from "./source";
import type { ChangesParameters, Comparison, OpenChanges } from "jade-client";
import type { Accessor } from "nsh";

import { effect, signal } from "nsh";

import { NOTHING_TOLD_YET } from "./source";

/** Follows with `open` what `shown` names, and keeps what came last for each comparison. */
export function followChanges(
	shown: Accessor<ChangesParameters | undefined>,
	open: (changes: ChangesParameters, listener: (told: OpenChanges) => void) => () => void,
): ToldChanges {
	const told = signal<ReadonlyMap<Comparison, OpenChanges>>(new Map());

	effect(() => {
		const changes = shown();

		if (!changes) return undefined;

		return open(changes, (next) => {
			told.update((current) =>
				new Map(current).set(changes.comparison, keepList(current.get(changes.comparison), next)),
			);
		});
	});

	return (comparison) => told().get(comparison) ?? NOTHING_TOLD_YET;
}

/** Until the plugin answers again, and after it failed, the list of before says more than none. */
function keepList(before: OpenChanges | undefined, next: OpenChanges): OpenChanges {
	return { ...next, repositories: next.repositories ?? before?.repositories };
}
