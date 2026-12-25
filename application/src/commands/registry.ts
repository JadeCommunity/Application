import type { Glyph } from "@jade/icons";
import type { Accessor, KeyBindingOptions } from "nsh";

import { computed, keymap, signal, untracked } from "nsh";

/** Something that the person can do from the command center and, when it has a shortcut, from the keyboard. */
export type Command = {
	/** Unique among the commands, such as `sidebar.toggle`. */
	readonly identifier: string;

	readonly icon: Glyph;

	/** What it does, in the language that shows. It may follow a state, such as to hide or to show. */
	readonly label: () => string;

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

type CommandRegistry = {
	/** The commands that exist now, in the order they came. */
	entries: Accessor<readonly Command[]>;

	/**
	 * Adds a command, and returns the function that takes it away.
	 *
	 * Throws when another command has its identifier or its shortcut, also one that does not exist now, and when NSH refuses the shortcut, so that a row never
	 * shows keys that run something else.
	 */
	register: (command: Command) => () => void;
};

/** The keys that open and close the command center. No command can have them. */
export const COMMAND_CENTER_SHORTCUT = "mod+k";

const commands = signal<readonly Command[]>([]);

const existing = computed(() => commands().filter(({ exists }) => exists?.() ?? true), {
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

/** Every command of the application. The command center lists them and gives them their keys. */
export const commandRegistry: CommandRegistry = {
	entries: existing,
	register: (command) => {
		refuseTaken(command, untracked(commands));
		commands.update((others) => [...others, command]);

		return () => commands.update((others) => others.filter((other) => other !== command));
	},
};

/**
 * The keys of a command as this system writes them, such as `⌘N`, for the tooltip of a button that does the same. This is
 * what ties a button to its command, so a button names the command and never writes keys. A command without a shortcut, or
 * one that does not exist, has none.
 */
export function commandKeys(identifier: string): string | undefined {
	const shortcut = existing().find((command) => command.identifier === identifier)?.shortcut;

	return shortcut === undefined ? undefined : keymap.label(shortcut);
}
