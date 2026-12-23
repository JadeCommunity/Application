import type { Accessor } from "nsh";

import { signal } from "nsh";

/** Entries that come and go while the application runs, such as those of the plugins that are on (M-0002). */
export type Registry<Entry> = {
	/** The entries, in the order they came. */
	entries: Accessor<readonly Entry[]>;

	/** Adds an entry, and returns the function that takes it away. */
	register: (entry: Entry) => () => void;
};

export function createRegistry<Entry>(): Registry<Entry> {
	const entries = signal<readonly Entry[]>([]);

	return {
		entries,
		register: (entry) => {
			entries.update((others) => [...others, entry]);

			return () => entries.update((others) => others.filter((other) => other !== entry));
		},
	};
}
