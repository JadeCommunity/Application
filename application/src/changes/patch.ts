import { countColumns } from "../components/molecules/step-details/change-size";

/** How much there is of the patch of one file. */
export type PatchSize = {
	/** The lines that show, and all of their characters. */
	lines: number;
	characters: number;

	/** The characters of the longest line, and the columns of that. */
	longest: number;
	columns: number;

	/** The columns of the greatest number of a line. */
	numberColumns: number;
};

const HUNK = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/;

/** Measures the lines of a patch after its header. A file that has only another name or mode has none. */
export function measurePatch(patch: string): PatchSize {
	let [lines, characters, start, greatest] = [0, 0, 0, 0];
	let longest = "";
	let isInHunk = false;

	while (start < patch.length) {
		const end = patch.indexOf("\n", start);
		const line = patch.slice(start, end === -1 ? patch.length : end);
		const hunk = HUNK.exec(line);

		start = end === -1 ? patch.length : end + 1;

		if (hunk) {
			isInHunk = true;
			greatest = Math.max(greatest, lastLine(hunk[1], hunk[2]), lastLine(hunk[3], hunk[4]));

			continue;
		}

		if (isInHunk) {
			lines += 1;
			characters += line.length;

			if (line.length > longest.length) longest = line;
		}
	}

	return {
		lines,
		characters,
		longest: longest.length,
		columns: countColumns(longest),
		numberColumns: Math.max(2, String(greatest).length),
	};
}

/** A line of one side of a patch, in the order that `DiffView` counts them. */
export type PatchLine = {
	number: number;

	/** `+`, `-`, or a blank for a line that did not change. */
	sign: string;
	text: string;
};

/**
 * The lines of both sides that a patch shows. The place of a line among those of its side is what `DiffView` calls it.
 * `rows` has them from the top, and one that did not change as a line of now.
 */
export type PatchSides = {
	old: readonly PatchLine[];
	new: readonly PatchLine[];
	rows: readonly { side: "old" | "new"; place: number }[];
};

export function readSides(patch: string): PatchSides {
	const sides: { old: PatchLine[]; new: PatchLine[] } = { old: [], new: [] };
	const rows: { side: "old" | "new"; place: number }[] = [];
	let [oldNumber, newNumber, oldLeft, newLeft] = [0, 0, 0, 0];

	for (const line of patch.split("\n")) {
		// A removed line can look like the header of a file, so the counts of a part say where it ends.
		const hunk = oldLeft > 0 || newLeft > 0 ? undefined : HUNK.exec(line);

		if (hunk) {
			[oldNumber, oldLeft] = [Number(hunk[1]), Number(hunk[2] ?? 1)];
			[newNumber, newLeft] = [Number(hunk[3]), Number(hunk[4] ?? 1)];

			continue;
		}

		const [sign, text] = [line.charAt(0) || " ", line.slice(1)];

		if (sign !== "+" && sign !== "\\" && oldLeft > 0) {
			if (sign === "-") rows.push({ side: "old", place: sides.old.length });

			sides.old.push({ number: oldNumber, sign, text });
			oldNumber += 1;
			oldLeft -= 1;
		}

		if (sign !== "-" && sign !== "\\" && newLeft > 0) {
			rows.push({ side: "new", place: sides.new.length });
			sides.new.push({ number: newNumber, sign, text });
			newNumber += 1;
			newLeft -= 1;
		}
	}

	return { ...sides, rows };
}

const lastLine = (first: string, count = "1") => Number(first) + Number(count) - 1;
