import type { Way } from "../../src/components/family/context";
import type { Stage, StateName } from "./stages";

import { signal, untracked } from "nsh";

import { DEFAULT_LIMIT } from "../../src/settings/host";
import { createStage } from "./stages";

/** What the picker changes: the place that shows the sessions of a session, and the state that shows. */
export function createWorkbench() {
	const way = signal<Way>("list");
	const limit = signal(DEFAULT_LIMIT);

	const create = (state: StateName) =>
		createStage(
			state,
			() => untracked(limit),
			() => show(state),
		);

	/** The state that comes in the place of the last one. */
	let next: StateName | undefined;

	const stage = signal<Stage | undefined>(create("growing"));

	/** Begins a state from its start, also the one that shows. */
	const show = (state: StateName) => {
		untracked(stage)?.clock.end();

		// The commands of the application before have to go first, because the next one has the same.
		stage.set(undefined);
		next = state;
		queueMicrotask(() => {
			if (next === undefined) return;

			stage.set(create(next));
			next = undefined;
		});
	};

	return { way, limit, stage, show };
}

export type Workbench = ReturnType<typeof createWorkbench>;
