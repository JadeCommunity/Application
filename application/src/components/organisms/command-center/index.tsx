import type { CommandCenterState } from "../../../commands/center";
import type { Session } from "../../../sessions/session";
import type { CommandRef } from "nsh/base";

import { Icon } from "@jade/components/icon";
import { searchIcon } from "@jade/icons";
import { announce, computed, effect, keymap, Text, untracked, windowSize } from "nsh";
import { Command as CommandList, Dialog } from "nsh/base";
import { t } from "nsh/i18n";

import { COMMAND_CENTER_SHORTCUT, commandRegistry } from "../../../commands/registry";
import { commandCenterClasses } from "./classes";
import { listHeight } from "./height";
import { commandResults, namesCommand, orderSessions, sessionResults } from "./results";

type CommandCenterProperties = {
	state: CommandCenterState;

	/** Every session of the profile. */
	sessions: Session[];

	/** The identifier of the open session, if one is open. */
	selected?: string;

	onSelect: (identifier: string) => void;
};

/**
 * The list over the window where the person finds a session or a command. It also gives the commands their keys, so it
 * is in the window from the start.
 */
export function CommandCenter(properties: CommandCenterProperties) {
	let list: CommandRef | undefined;

	const { isOpen, query, open, close, run } = untracked(() => properties.state);
	const classes = () => commandCenterClasses();

	const openSession = (session: Session) => {
		close();
		properties.onSelect(session.identifier);
	};

	// A key searches the sessions without ordering them again. While the list is closed nothing orders them, because they
	// change with every message.
	const sessions = computed(() => (isOpen() ? orderSessions(properties.sessions) : []));

	// A person opens the list mostly to go to a session, and first to one that waits. Once they type the name of a command,
	// the commands go first: few of them match, and hundreds of sessions could hide them.
	const results = computed(() => {
		const words = query().trim();
		const commandsFirst = words !== "" && namesCommand(words);
		const found = [sessionResults(sessions(), words, properties.selected, openSession), commandResults(words, run)];

		return new Map((commandsFirst ? found.reverse() : found).flat().map((result) => [result.item.id, result]));
	});

	const nothingFound = () => t("commandCenter.empty", { search: query().trim() });
	const items = () => [...results().values()].map((result) => result.item);

	keymap.bind(COMMAND_CENTER_SHORTCUT, () => (isOpen() ? close() : open()));

	effect(() => {
		for (const command of commandRegistry.entries())
			if (command.shortcut) keymap.bind(command.shortcut, () => run(command), command.binding);
	});

	// After a key, NSH highlights the first of the rows that were there before it, and keeps that row among the new ones.
	effect(() => {
		query();

		if (!untracked(isOpen)) return;

		const rows = untracked(items);
		const first = rows.find((item) => !item.disabled);

		if (first) list?.highlight(first.id);

		if (rows.length === 0) announce(nothingFound());
	});

	return (
		<Dialog
			open={isOpen()}
			// better-motion: what people open many times a day has no motion. It closes at once too, since the next key is for
			// the window.
			animation="none"
			accessibilityLabel={t("commandCenter.label")}
			class={classes().base()}
			backdropClass={classes().backdrop()}
			backdropTestID="commandCenterBackdrop"
			onOpenChange={(change) => {
				if (!change.open) close();
			}}
		>
			<CommandList
				ref={(element) => (list = element)}
				items={items()}
				// The search of NSH wants the words together, in their order and with their accents.
				filterable={false}
				separator={false}
				autoFocus
				placeholder={t("commandCenter.search")}
				searchAccessibilityLabel={t("commandCenter.search")}
				accessibilityLabel={t("commandCenter.results")}
				class={classes().list()}
				searchBarClass={classes().searchBar()}
				searchClass={classes().search()}
				listClass={classes().rows()}
				listStyle={{ maxHeight: listHeight(items(), windowSize().height) }}
				groupClass={classes().group()}
				itemClass={classes().row()}
				searchPrefix={<Icon glyph={searchIcon} class={classes().searchIcon()} />}
				empty={<Text class={classes().empty()}>{nothingFound()}</Text>}
				renderItem={(entry) => results().get(entry.id)?.draw(entry)}
				onQueryChange={(change) => query.set(change.query)}
				onCancel={close}
				onSelect={({ id }) => results().get(id)?.choose()}
			/>
		</Dialog>
	);
}
