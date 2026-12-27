import type { Agent, AgentModel } from "jade-client";

import { holdsWords, searchable } from "../search";
import { modelKey } from "./model-shelf";

/** A model in the list of the picker, with the agent that runs it. */
export type ModelLine = { key: string; agent: Agent; model: AgentModel };

/** The favorites in the row of the agents. No agent has this identifier, because theirs are words with hyphens. */
export const FAVORITES = "/favorites";

export function linesOf(agents: readonly Agent[]): ModelLine[] {
	return agents.flatMap((agent) =>
		(agent.models ?? []).map((model) => ({ key: modelKey(agent.identifier, model.value), agent, model })),
	);
}

type Look = { query: string; tab: string; isFavorite: (line: ModelLine) => boolean };

/** The lines that show: those of one agent, the favorites, or with a search what it finds in all of them. */
export function findLines(lines: readonly ModelLine[], { query, tab, isFavorite }: Look): ModelLine[] {
	const isShown = ({ agent, model }: ModelLine) => holdsWords(searchable(`${model.name} ${agent.name}`), query);
	const isInTab = (line: ModelLine) => (tab === FAVORITES ? isFavorite(line) : line.agent.identifier === tab);

	return lines.filter(query.trim() === "" ? isInTab : isShown);
}

/** The heading of a group in a list that has every agent. */
export type ModelHeading = { tab: string; agent?: Agent; count: number; isOpen: boolean };

/** Every agent with its models in one list, each under a heading, after the favorites when there are some. */
export function groupLines(
	agents: readonly Agent[],
	isFavorite: (line: ModelLine) => boolean,
	opened: ReadonlySet<string>,
): (ModelHeading & { lines: ModelLine[] })[] {
	const favorites = linesOf(agents).filter(isFavorite);

	const groups = agents.map((agent) => ({ tab: agent.identifier, agent, all: linesOf([agent]) }));

	return [...(favorites.length > 0 ? [{ tab: FAVORITES, agent: undefined, all: favorites }] : []), ...groups].map(
		({ tab, agent, all }) => ({
			tab,
			agent,
			count: all.length,
			isOpen: opened.has(tab),
			lines: opened.has(tab) ? all : [],
		}),
	);
}

/** The groups that are open at first: all of them where they fit, and otherwise the one of the agent that is taken. */
export function openAtFirst(agents: readonly Agent[], taken: string, most: number): ReadonlySet<string> {
	const count = agents.reduce((sum, { models = [] }) => sum + models.length + 1, 0);

	return new Set(count <= most ? agents.map(({ identifier }) => identifier) : [taken]);
}
