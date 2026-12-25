import type { Accessor } from "nsh";

import { signal } from "nsh";

/** Entries that come and go while the application runs, such as those of the plugins that are on (M-0002). */
export type Registry<Entry> = {
	/** The entries, in the order they came. */
	entries: Accessor<readonly Entry[]>;

	/** Adds an entry, and returns the function that takes it away. */
	register: (entry: Entry) => () => void;

	/** Calls `listener` after each change, for what the entries change outside of the graph, such as the theme of NSH. */
	onChange: (listener: () => void) => void;
};

export function createRegistry<Entry>(): Registry<Entry> {
	const entries = signal<readonly Entry[]>([]);
	const listeners: (() => void)[] = [];

	const change = (update: (current: readonly Entry[]) => readonly Entry[]) => {
		entries.update(update);

		for (const listener of listeners) listener();
	};

	return {
		entries,
		register: (entry) => {
			change((others) => [...others, entry]);

			return () => change((others) => others.filter((other) => other !== entry));
		},
		onChange: (listener) => listeners.push(listener),
	};
}
