import type { ChangedContent, ChangedContentOutcome, RequestFailure } from "jade-client";

import { signal } from "nsh";

/** What there is of the change of one file. */
export type FileReading = {
	/** The change, also of before while a newer one is on its way or failed. */
	content?: ChangedContent;

	/** Why it did not come the last time. */
	failure?: RequestFailure;
};

export type FileReader = {
	/** What there is of a file, by its key. There is none before the first answer. */
	of: (key: string) => FileReading | undefined;

	/** Reads a file, after those that wait. One that waits already is read once. */
	read: (key: string, ask: () => Promise<ChangedContentOutcome>) => void;

	/** Forgets a file that nobody looks at. */
	forget: (key: string) => void;
};

/** Reads the changes of files one after the other, so that a plugin with much to do gets one question at a time. */
export function createFileReader(): FileReader {
	const readings = signal<ReadonlyMap<string, FileReading>>(new Map());
	const waiting = new Map<string, () => Promise<ChangedContentOutcome>>();

	/** The files that somebody looks at. One can be closed while its change is on its way. */
	const wanted = new Set<string>();
	let isReading = false;

	const keep = (key: string, outcome: ChangedContentOutcome) => {
		if (!wanted.has(key)) return;

		readings.update((current) => {
			const before = current.get(key);

			if (outcome.kind === "failed")
				return new Map(current).set(key, { content: before?.content, failure: outcome.failure });

			// The same again is no change, and the lines would be drawn again for it.
			const content = isSame(before?.content, outcome.content) ? before?.content : outcome.content;

			return new Map(current).set(key, { content });
		});
	};

	const readNext = async () => {
		if (isReading) return;

		isReading = true;

		for (let [next] = waiting; next; [next] = waiting) {
			const [key, ask] = next;

			waiting.delete(key);

			// oxlint-disable-next-line no-await-in-loop -- One after the other is the point.
			keep(key, await ask());
		}

		isReading = false;
	};

	return {
		of: (key) => readings().get(key),
		read: (key, ask) => {
			wanted.add(key);
			waiting.set(key, ask);
			void readNext();
		},
		forget: (key) => {
			wanted.delete(key);
			waiting.delete(key);
			readings.update((current) => new Map([...current].filter(([other]) => other !== key)));
		},
	};
}

function isSame(first: ChangedContent | undefined, second: ChangedContent): boolean {
	const patchOf = (content: ChangedContent) => (content.type === "patch" ? content.patch : undefined);

	return first?.type === second.type && patchOf(first) === patchOf(second);
}
