import type { Registry } from "../registry";
import type { Glyph } from "@jade/icons";
import type { KeyBindingOptions } from "nsh";

import { cleanup, computed, keymap, untracked } from "nsh";

import { createRegistry } from "../registry";

/** Something that the person can do from the command center and, when it has a shortcut, from the keyboard. */
export type Command = {
	/** Unique among the commands, such as `sidebar.toggle`. */
	readonly identifier: string;

	readonly icon: Glyph;

	/** What it does, in the language that shows. It may follow a state, such as to hide or to show. */
	readonly label: () => string;

	/** What the menu of the application calls it, short and in capitals as macOS writes them. Without it, that is the label. */
	readonly menuLabel?: () => string;

	/** More words that find it, in one text: other names for what it does. */
	readonly words?: () => string;

	/** The heading it stands under: the name of its plugin. The commands of Jade have none. */
	readonly group?: string;

	/** The keys that run it from anywhere, as `keymap` of NSH writes them, such as `mod+b`. */
	readonly shortcut?: string;

	/**
	 * How NSH hears its keys, when once for each press and never in a field that uses them is not right. A held key repeats
	 * only what does no harm many times.
	 */
	readonly binding?: Pick<KeyBindingOptions, "when" | "repeat">;

	/**
	 * Whether there is such a command now, for one that comes and goes with what it is about, such as an open side. Without
	 * it there always is. A component registers the command once and says here when it exists, because an effect that
	 * registers one writes to the list from inside the graph.
	 */
	readonly exists?: () => boolean;

	/** Whether it can run now. While it cannot, its row is dimmed and its keys do nothing. */
	readonly available?: () => boolean;

	readonly run: () => void;
};

/** The keys that open and close the command center. No command can have them. */
export const COMMAND_CENTER_SHORTCUT = "mod+k";

const commands = createRegistry<Command>();

const existing = computed(() => commands.entries().filter(({ exists }) => exists?.() ?? true), {
	equals: (previous, next) => previous.length === next.length && next.every((command, at) => command === previous[at]),
});

function refuseTaken(command: Command, others: readonly Command[]) {
	if (others.some((other) => other.identifier === command.identifier))
		throw new Error(`There is already a command ${command.identifier}.`);

	if (command.shortcut === undefined) return;

	// NSH throws here for keys that it cannot read or that the system keeps.
	keymap.bind(command.shortcut, () => {})();

	// Two spellings of the same keys have the same label.
	const keys = keymap.label(command.shortcut);
	const taken = [COMMAND_CENTER_SHORTCUT, ...others.flatMap((other) => other.shortcut ?? [])];

	if (taken.some((shortcut) => keymap.label(shortcut) === keys))
		throw new Error(`The keys ${keys} of ${command.identifier} already have a command.`);
}

/**
 * Every command of the application. The command center lists those that exist now and gives them their keys. A command
 * whose identifier or shortcut another one has is refused with an error, also when that one does not exist now, and so are
 * keys that NSH refuses. A row then never shows keys that run something else.
 */
export const commandRegistry: Registry<Command> = {
	...commands,
	entries: existing,
	register: (command) => {
		refuseTaken(command, untracked(commands.entries));

		return commands.register(command);
	},
};

/** A command by its identifier, also while it does not exist, because a menu dims it then. */
export function findCommand(identifier: string): Command | undefined {
	return commands.entries().find((command) => command.identifier === identifier);
}

/** Whether a command exists and can run now. */
export function canRun({ exists, available }: Command): boolean {
	return (exists?.() ?? true) && (available?.() ?? true);
}

/** Registers the commands of a component, which go with it. The command center lists them in this order. */
export function registerCommands(added: readonly Command[]) {
	for (const command of added) cleanup(commandRegistry.register(command));
}

/**
 * The keys of a command as this system writes them, such as `⌘N`, for the tooltip of a button that does the same. This is
 * what ties a button to its command, so a button names the command and never writes keys. A command without a shortcut, or
 * one that does not exist, has none.
 */
export function commandKeys(identifier: string): string | undefined {
	const shortcut = existing().find((command) => command.identifier === identifier)?.shortcut;

	return shortcut === undefined ? undefined : keymap.label(shortcut);
}
