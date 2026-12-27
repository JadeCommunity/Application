import type { Agent, AgentModel } from "jade-client";

import { holdsWords, searchable } from "../search";
import { modelKey } from "./model-shelf";

/** A model in the list of the picker, with the agent that runs it. */
export type ModelLine = { key: string; agent: Agent; model: AgentModel };

/** What tells the group of the favorites from that of an agent, whose identifiers are words with hyphens. */
export const FAVORITES = "/favorites";

/** The models of one agent, or the favorites, under their heading. */
export type ModelGroup = {
	/** The identifier of the agent, or `FAVORITES`. */
	identifier: string;

	/** There is none for the favorites. */
	agent?: Agent;

	/** How many models it has, also while it is folded. */
	count: number;
	isOpen: boolean;

	/** What shows of it. */
	lines: ModelLine[];
};

export function linesOf(agents: readonly Agent[]): ModelLine[] {
	return agents.flatMap((agent) =>
		(agent.models ?? []).map((model) => ({ key: modelKey(agent.identifier, model.value), agent, model })),
	);
}

type Look = {
	query: string;
	isFavorite: (line: ModelLine) => boolean;

	/** Whether the favorites have a group. */
	hasFavorites: boolean;

	/** The groups that the person has open. */
	opened: ReadonlySet<string>;
};

/** The favorites and the models of each agent. A search has all that it finds, under the agents, and folds nothing. */
export function groupLines(agents: readonly Agent[], { query, isFavorite, hasFavorites, opened }: Look): ModelGroup[] {
	const isSearching = query.trim() !== "";
	const isFound = ({ agent, model }: ModelLine) => holdsWords(searchable(`${model.name} ${agent.name}`), query);

	const group = (identifier: string, all: ModelLine[], agent?: Agent): ModelGroup => {
		const isOpen = isSearching || opened.has(identifier);

		return { identifier, agent, count: all.length, isOpen, lines: isOpen ? all : [] };
	};

	const ofAgents = agents.map((agent) => {
		const all = linesOf([agent]);

		return group(agent.identifier, isSearching ? all.filter(isFound) : all, agent);
	});

	if (isSearching) return ofAgents.filter(({ count }) => count > 0);

	return hasFavorites ? [group(FAVORITES, linesOf(agents).filter(isFavorite)), ...ofAgents] : ofAgents;
}
