import type { Command } from "../../../commands/registry";
import type { Session } from "../../../sessions/session";
import type { CommandRef } from "nsh/base";

import { Icon } from "@jade/components/icon";
import { searchIcon } from "@jade/icons";
import { announce, computed, effect, keymap, signal, Text, untracked, View } from "nsh";
import { Command as CommandList, Dialog } from "nsh/base";
import { t } from "nsh/i18n";

import { COMMAND_CENTER_SHORTCUT, commandRegistry } from "../../../commands/registry";
import { commandCenterClasses } from "./classes";
import { commandResults, orderSessions, sessionResults } from "./results";

type CommandCenterProperties = {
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

	const open = signal(false);
	const query = signal("");

	// Whether the keyboard moved the highlight last. The rows never have the focus, so `focus-visible` cannot tell.
	const movedByKeys = signal(false);
	const classes = () => commandCenterClasses({ movedByKeys: movedByKeys() });

	let highlighted: string | null = null;
	let pointed: string | undefined;
	let searches = false;

	// NSH keeps the keys that move the highlight to itself, so a move is theirs when nothing else made it: the list that
	// opens, which had no highlight before, the search or the pointer.
	const followHighlight = (row: string | null) => {
		movedByKeys.set(highlighted !== null && !searches && row !== pointed);
		highlighted = row;

		if (row !== pointed) pointed = undefined;
	};

	const point = (row: string) => {
		pointed = row;
		movedByKeys.set(false);
	};

	const toggle = () => {
		query.set("");
		highlighted = null;
		open.set(!open());
	};

	const run = (command: Command) => {
		if (command.available?.() === false) return;

		open.set(false);
		command.run();
	};

	const openSession = (session: Session) => {
		open.set(false);
		properties.onSelect(session.identifier);
	};

	// A key searches the sessions without ordering them again. While the list is closed nothing orders them, because they
	// change with every message.
	const sessions = computed(() => (open() ? orderSessions(properties.sessions) : []));

	// A person opens the list mostly to go to a session, and first to one that waits. Once they type, the commands go
	// first: few of them match, and hundreds of sessions could hide them.
	const results = computed(() => {
		const words = query().trim();
		const found = [sessionResults(sessions(), words, properties.selected, openSession), commandResults(words, run)];

		return new Map((words === "" ? found : found.reverse()).flat().map((result) => [result.item.id, result]));
	});

	const items = () => [...results().values()].map((result) => result.item);

	keymap.bind(COMMAND_CENTER_SHORTCUT, toggle);

	effect(() => {
		for (const command of commandRegistry.entries())
			if (command.shortcut) keymap.bind(command.shortcut, () => run(command));
	});

	// After a key, NSH highlights the first of the rows that were there before it, and keeps that row among the new ones.
	effect(() => {
		query();

		if (!untracked(open)) return;

		const rows = untracked(items);
		const first = rows.find((item) => !item.disabled);

		// NSH tells of the moves of a search after this, in the same turn.
		searches = true;
		pointed = undefined;
		movedByKeys.set(false);
		setTimeout(() => (searches = false), 0);

		if (first) list?.highlight(first.id);

		if (rows.length === 0) announce(t("commandCenter.empty"));
	});

	return (
		<Dialog
			open={open()}
			// better-motion: what people open many times a day has no motion. It closes at once too, since the next key is for
			// the window.
			animation="none"
			accessibilityLabel={t("commandCenter.label")}
			class={classes().base()}
			backdropClass={classes().backdrop()}
			backdropTestID="commandCenterBackdrop"
			onOpenChange={(change) => open.set(change.open)}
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
				groupClass={classes().group()}
				itemClass={classes().row()}
				searchPrefix={<Icon glyph={searchIcon} class={classes().searchIcon()} />}
				empty={<Text class={classes().empty()}>{t("commandCenter.empty")}</Text>}
				renderItem={(entry) => (
					<View class={classes().rowContent()} onMouseMove={() => point(entry.id)}>
						{results().get(entry.id)?.draw(entry)}
					</View>
				)}
				onHighlightChange={(change) => followHighlight(change.highlighted)}
				onQueryChange={(change) => query.set(change.query)}
				onCancel={() => open.set(false)}
				onSelect={({ id }) => results().get(id)?.choose()}
			/>
		</Dialog>
	);
}
