import type { Command } from "../../../commands/registry";
import type { Session, SessionState } from "../../../sessions/session";
import type { JSX } from "nsh";
import type { CommandEntry, CommandItem } from "nsh/base";

import { t } from "nsh/i18n";

import { commandRegistry } from "../../../commands/registry";
import { holdsWords, searchable } from "../../../search";
import { formatCount, formatState } from "../../../sessions/format";
import { nameProject, sessionText } from "../../../sessions/state";
import { CommandOption } from "../../molecules/command-option";
import { SessionOption } from "../../molecules/session-option";

/** A row of the list, with what it draws and what choosing it does. */
export type Result = {
	item: CommandItem;
	draw: (entry: CommandEntry) => JSX.Element;
	choose: () => void;
};

/** A session with the text that a search looks in. */
export type SearchableSession = { session: Session; text: string };

// Before anything is typed, the commands stay in sight under the sessions. Nobody scrolls through more results than
// these: another word finds the session.
const SUGGESTED_SESSIONS = 5;
const FOUND_SESSIONS = 50;

const RANKS: Readonly<Record<SessionState, number>> = { waiting: 0, active: 1, working: 1, settled: 2 };

/**
 * The sessions as the list orders them: those that wait for the person first, from the longest wait, then the others from
 * the last that changed, and the settled ones after all of them.
 */
export function orderSessions(sessions: Session[]): SearchableSession[] {
	return sessions
		.toSorted((first, second) => {
			const direction = first.state === "waiting" ? -1 : 1;

			return RANKS[first.state] - RANKS[second.state] || direction * (first.ageMinutes - second.ageMinutes);
		})
		.map((session) => ({ session, text: sessionText(session) }));
}

/** The sessions that hold the words of `query`. Without a query, the first ones where the person is not already. */
export function sessionResults(
	sessions: SearchableSession[],
	query: string,
	selected: string | undefined,
	choose: (session: Session) => void,
): Result[] {
	const found = sessions.filter(({ session, text }) =>
		query === "" ? session.identifier !== selected : holdsWords(text, query),
	);

	const shown = found.slice(0, query === "" ? SUGGESTED_SESSIONS : FOUND_SESSIONS);
	const count = query === "" ? sessions.length : found.length;
	const group =
		shown.length === found.length
			? t("commandCenter.groups.sessions")
			: t("commandCenter.groups.someSessions", { shown: formatCount(shown.length), count: formatCount(count) });

	return shown.map(({ session }) => {
		const isOpen = session.identifier === selected;
		const state = isOpen ? t("commandCenter.openSession") : formatState(session);

		// The row shows its host only when nothing else in it says why the search found it.
		const project = nameProject(session.project);
		const host = holdsWords(searchable(`${project} ${session.title}`), query) ? undefined : session.host;
		const place = host === undefined ? project : `${project} · ${host}`;

		return {
			item: {
				id: `session/${session.identifier}`,
				// Screen readers read this and nothing that the row draws.
				label: `${session.title}, ${place}, ${state}`,
				group,
			},
			draw: () => (
				<SessionOption session={session} host={host} state={state} waiting={session.state === "waiting" && !isOpen} />
			),
			choose: () => choose(session),
		};
	});
}

function isNamed(command: Command, query: string): boolean {
	return holdsWords(searchable(command.label()), query);
}

/** Whether the name of a command holds the words of `query`. Its other words do not count, because no row shows them. */
export function namesCommand(query: string): boolean {
	return commandRegistry.entries().some((command) => isNamed(command, query));
}

/**
 * The commands that hold the words of `query`, those of Jade first and then those of each plugin. In each group, those
 * whose name holds the words come before those that only match by their other words.
 */
export function commandResults(query: string, choose: (command: Command) => void): Result[] {
	const commands = commandRegistry
		.entries()
		.toSorted((first, second) => Number(isNamed(second, query)) - Number(isNamed(first, query)));
	const groups = new Set([undefined, ...commands.map((command) => command.group)]);

	return [...groups].flatMap((group) =>
		commands.flatMap((command): Result[] => {
			if (command.group !== group) return [];

			const text = searchable([command.label(), command.words?.(), group].join(" "));

			if (!holdsWords(text, query)) return [];

			return [
				{
					item: {
						id: `command/${command.identifier}`,
						label: command.label(),
						group: group ?? t("commandCenter.groups.commands"),
						shortcut: command.shortcut,
						disabled: command.available?.() === false,
					},
					draw: (entry) => <CommandOption icon={command.icon} label={entry.label} keys={entry.shortcutLabel} />,
					choose: () => choose(command),
				},
			];
		}),
	);
}
