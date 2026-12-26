import type { Command } from "./registry";
import type { Accessor, Signal } from "nsh";

import { signal } from "nsh";

import { canRun } from "./registry";

/** The list over the window with the sessions and the commands, for what opens it and for what runs a command. */
export type CommandCenterState = {
	isOpen: Accessor<boolean>;

	/** What the person typed in it. */
	query: Signal<string>;

	/** Opens it without what was typed last. */
	open: () => void;
	close: () => void;

	/** Runs a command if it can run now, whether a row, its keys or the menu asked for it. The list closes first. */
	run: (command: Command) => void;
};

export function createCommandCenter(): CommandCenterState {
	const isOpen = signal(false);
	const query = signal("");

	return {
		isOpen,
		query,
		open: () => {
			query.set("");
			isOpen.set(true);
		},
		close: () => isOpen.set(false),
		run: (command) => {
			if (!canRun(command)) return;

			isOpen.set(false);
			command.run();
		},
	};
}
