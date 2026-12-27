import type { SlashCommand } from "jade-client";

import { createSearch, searchable } from "../search";

/** The most commands that a search gives. Nobody goes through more, because another letter finds the command. */
const MAXIMUM_COMMANDS = 50;

/** How many letters a query needs to look in what a command does. Fewer are in nearly every sentence. */
const LEAST_OF_DESCRIPTION = 3;

/** What the person looks for: the first word of a message that begins with a slash, up to the caret. */
export function readCommandQuery(
	text: string,
	caret: number,
): { start: number; end: number; query: string } | undefined {
	const word = /^\/(\S*)$/.exec(text.slice(0, caret));

	return word ? { start: 0, end: caret, query: word[1] } : undefined;
}

/**
 * The commands for a query, and how many there are: first those whose name begins with it, then those that have it in the
 * name, and then those that only say it in what they do. Each part keeps the order of the agent.
 */
export function findCommands(
	commands: readonly SlashCommand[],
	query: string,
): { commands: readonly SlashCommand[]; total: number } {
	const isFound = createSearch(query);
	const start = searchable(query);

	const rankOf = ({ name, description }: SlashCommand) => {
		const text = searchable(name);

		// What kind of command it is can stand before its name, as in `skill:review`.
		if (text.startsWith(start) || text.includes(`:${start}`)) return 0;

		if (isFound(text)) return 1;

		return start.length >= LEAST_OF_DESCRIPTION && isFound(searchable(description)) ? 2 : undefined;
	};

	const ranked = commands.flatMap((command) => {
		const rank = rankOf(command);

		return rank === undefined ? [] : [{ command, rank }];
	});

	return {
		commands: ranked
			.toSorted((first, second) => first.rank - second.rank)
			.slice(0, MAXIMUM_COMMANDS)
			.map(({ command }) => command),
		total: ranked.length,
	};
}
