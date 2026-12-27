import type { ModelChoice } from "../../../sessions/choices";
import type { ModelGroup, ModelLine } from "../../../sessions/model-lines";

import { computed, signal, untracked } from "nsh";

import { FAVORITES, groupLines, linesOf } from "../../../sessions/model-lines";
import { modelKey } from "../../../sessions/model-shelf";
import { isReady } from "../../../sessions/starting";

function isStarred({ shelf }: ModelChoice, { agent, model }: ModelLine): boolean {
	return shelf.isFavorite(agent.identifier, model.value);
}

/** What is open as the choices open: the agent of the model that is taken. The favorites would show that one twice. */
function openedFirst({ agents, agent }: ModelChoice): string | undefined {
	return agent ?? (agents.find(isReady) ?? agents.at(0))?.identifier;
}

/** The groups as they are when the choices open. */
export function firstGroups(choice: ModelChoice): ModelGroup[] {
	return groupLines(choice.agents, {
		query: "",
		isFavorite: (line) => isStarred(choice, line),
		hasFavorites: linesOf(choice.agents).some((line) => isStarred(choice, line)),
		opened: new Set([openedFirst(choice) ?? ""]),
	});
}

/** Whether a list needs headings: with one agent alone and no favorite there is nothing to tell apart. */
export function hasHeadings(groups: readonly ModelGroup[]): boolean {
	return groups.length > 1;
}

/** The models of a choice in their groups, with what the person folds and searches while the choices are open. */
export function createModelGroups(choice: () => ModelChoice) {
	const first = untracked(() => firstGroups(choice()));
	const query = signal("");
	const opened = signal<ReadonlySet<string>>(
		new Set(first.flatMap(({ identifier, isOpen }) => (isOpen ? [identifier] : []))),
	);

	const isFavorite = (line: ModelLine) => isStarred(choice(), line);
	const takenKey = () => modelKey(choice().agent ?? "", choice().model?.value ?? "");

	const groups = computed(() =>
		groupLines(choice().agents, {
			query: query(),
			isFavorite,

			// It neither comes nor goes with a star, which would move every line under the pointer.
			hasFavorites: first.some(({ identifier }) => identifier === FAVORITES),
			opened: opened(),
		}),
	);

	return {
		query,
		groups,
		isSearching: () => query().trim() !== "",

		/** A search in several agents has headings too, also when it finds something in only one. */
		hasHeadings: () => hasHeadings(first),
		isFavorite,
		toggleFavorite: ({ agent, model }: ModelLine) => choice().shelf.toggleFavorite(agent.identifier, model.value),

		fold: (identifier: string, isFolded: boolean) =>
			opened.update((current) => {
				const others = [...current].filter((other) => other !== identifier);

				return new Set(isFolded ? others : [...others, identifier]);
			}),

		isTaken: ({ key }: ModelLine) => key === takenKey(),

		/** Whether the agent takes its time for this model, or for another effort of it. */
		isPicking: ({ agent, model }: ModelLine) =>
			agent.identifier === choice().agent && model.value === choice().picking?.model.value,

		/** The level that a press on the line takes, from 0: the one that runs, or the last one with that model. */
		levelOf: (line: ModelLine) => {
			const effort =
				line.key === takenKey() ? choice().effort?.value : choice().shelf.effortOf(line.agent.identifier, line.model);
			const index = (line.model.efforts ?? []).findIndex(({ value }) => value === effort);

			return index === -1 ? undefined : index;
		},

		take: (line: ModelLine, level: number | undefined) => {
			const effort = line.model.efforts?.[level ?? -1]?.value;

			if (line.key !== takenKey() || effort !== choice().effort?.value)
				choice().pickModel(line.agent, line.model, effort);
		},
	};
}

export type ModelGroups = ReturnType<typeof createModelGroups>;
