import type { LineRange } from "../../../changes/comment-place";
import type { PatchSides } from "../../../changes/patch";
import type { Accessor } from "nsh";
import type { DiffViewRef } from "nsh/base";

import { cleanup, effect, keymap, signal, untracked } from "nsh";

/** `DiffView` takes Return and the space bar for itself. */
const KEY = "c";

type LinePickerOptions = {
	view: Accessor<DiffViewRef | undefined>;
	sides: Accessor<PatchSides>;

	/** Whether the keyboard is on the lines. */
	isActive: Accessor<boolean>;

	onPick: (range: LineRange) => void;
};

/**
 * Chooses lines with the keyboard, which `DiffView` does only with the pointer. The key begins at the first line in sight,
 * the arrows go on from there, with Shift over several, and the same key takes them.
 */
export function createLinePicker({ view, sides, isActive, onPick }: LinePickerOptions) {
	/** The line where it began, and the one where the keyboard is, as a range that can go up. */
	const range = signal<LineRange>();

	const picked = (): LineRange | undefined => {
		const chosen = range();

		return chosen && { ...chosen, start: Math.min(chosen.start, chosen.end), end: Math.max(chosen.start, chosen.end) };
	};

	const end = () => range.set(undefined);

	const begin = async () => {
		const [first] = (await view()?.visibleRange())?.new ?? [];
		const inSight = first ? sides().new.findIndex(({ number }) => number > first.start) : -1;
		const start = sides().rows.at(0);

		if (inSight !== -1) return range.set({ side: "new", start: inSight, end: inSight });

		if (start) range.set({ side: start.side, start: start.place, end: start.place });
	};

	const move = (by: 1 | -1) => () => {
		const chosen = range();

		if (!chosen) return;

		const { rows } = sides();
		const next = rows.at(
			Math.max(0, rows.findIndex(({ side, place }) => side === chosen.side && place === chosen.end) + by),
		);

		if (next) range.set({ side: next.side, start: next.place, end: next.place });
	};

	/** A comment is about lines of one side, so the others between them are passed over. */
	const extend = (by: 1 | -1) => () => {
		const chosen = range();

		if (!chosen) return;

		const next = chosen.end + by;

		if (next >= 0 && next < sides()[chosen.side].length) range.set({ ...chosen, end: next });
	};

	effect(() => {
		if (!isActive()) {
			// Another visit begins anew.
			if (untracked(range)) queueMicrotask(end);

			return undefined;
		}

		if (!range()) {
			cleanup(keymap.bind(KEY, () => void begin(), { when: "always" }));

			return undefined;
		}

		cleanup(
			keymap.bind(
				{ up: move(-1), down: move(1), "shift+up": extend(-1), "shift+down": extend(1) },
				{ repeat: true, when: "always" },
			),
		);

		cleanup(
			keymap.bind(
				{
					[KEY]: () => {
						const chosen = picked();

						end();

						if (chosen) onPick(chosen);
					},
					escape: end,
				},
				{ when: "always" },
			),
		);

		return undefined;
	});

	return { picked, end };
}
