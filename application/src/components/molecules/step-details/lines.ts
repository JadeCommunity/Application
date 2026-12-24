import type { FileChange } from "../../../sessions/transcript";

import { DiffView } from "nsh/base";

/** The most characters of a file, before and after, whose changed lines are counted while the row draws. */
const COUNTED_CHARACTERS = 400_000;

/** The lines of a part of a long output. Each part is one view, and only those in sight exist. */
const LINES_OF_PART = 40;
const CHARACTERS_OF_PART = 4000;

type LineCounts = { added: number; removed: number };

const counted = new WeakMap<FileChange, LineCounts>();

/** The lines that changes of files added and removed, or nothing when there is no change or one is too long to count. */
export function countLines(changes: readonly FileChange[]): LineCounts | undefined {
	if (changes.length === 0) return undefined;

	const total = { added: 0, removed: 0 };

	for (const change of changes) {
		const counts = counted.get(change) ?? count(change);

		if (!counts) return undefined;

		counted.set(change, counts);
		total.added += counts.added;
		total.removed += counts.removed;
	}

	return total;
}

function count({ oldText, newText }: FileChange): LineCounts | undefined {
	if ((oldText?.length ?? 0) + newText.length > COUNTED_CHARACTERS) return undefined;

	const { added, deleted } = DiffView.stats(oldText ?? "", newText);

	return { added, removed: deleted };
}

/** A long text in parts of whole lines. A line that is longer than a part goes on in the next one. */
export function splitText(text: string): string[] {
	const parts: string[] = [];
	let start = 0;

	while (start < text.length) {
		let end = start;

		for (let line = 0; line < LINES_OF_PART && end < text.length; line += 1) {
			const lineEnd = text.indexOf("\n", end);
			end = lineEnd === -1 ? text.length : lineEnd + 1;
		}

		end = Math.min(end, start + CHARACTERS_OF_PART);
		parts.push(text.slice(start, end).replace(/\n$/, ""));
		start = end;
	}

	return parts;
}
