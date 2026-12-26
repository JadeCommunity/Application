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
