import { signal } from "nsh";

/**
 * What the drawings of T-0237 show in the place of the recommendation. This file and what reads it go once the owner chose.
 *
 * - `tone`: the fill of the slider is a stronger mint with each level, or goes from the mint to the amber.
 * - `modes`: the permission modes are a list with every sentence, or a slider with one sentence at a time.
 */
export const trial = signal<{ tone: "mint" | "warm"; modes: "list" | "slider" }>({ tone: "mint", modes: "list" });

/**
 * What a drag of the slider calls, for a film that moves the thumb step by step. A test can drag it on macOS, and cannot take
 * a picture before the drag ends.
 */
export const filmedDrag: { hold?: (point: number) => void; release?: (isTaken: boolean) => void } = {};

/** The color at that part of the way from one color to another, both as `#rrggbb`. */
export function mixColors(from: string, to: string, part: number): string {
	const channel = (color: string, index: number) => Number.parseInt(color.slice(1 + 2 * index, 3 + 2 * index), 16);

	return [0, 1, 2].reduce((mixed, index) => {
		const value = Math.round(channel(from, index) * (1 - part) + channel(to, index) * part);

		return mixed + value.toString(16).padStart(2, "0");
	}, "#");
}
