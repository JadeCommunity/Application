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

const lastLine = (first: string, count = "1") => Number(first) + Number(count) - 1;
