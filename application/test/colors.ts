import type { Color } from "culori";

import { blend, converter, differenceEuclidean, formatHex, parse, wcagContrast } from "culori";

const lightOf = converter("lrgb");
const oklchOf = converter("oklch");
const distance = differenceEuclidean("oklab");

type Matrix = readonly (readonly [number, number, number])[];

/**
 * How a person sees the light of a color: with all three kinds of cones, or without one of them, after Machado, Oliveira and
 * Fernandes (2009). Without the first two kinds, red and green look alike. The filters of culori have the same matrices, and
 * put them on the values of a color in the place of its light.
 */
export const SIGHTS = {
	full: [
		[1, 0, 0],
		[0, 1, 0],
		[0, 0, 1],
	],
	protanopia: [
		[0.152_286, 1.052_583, -0.204_868],
		[0.114_503, 0.786_281, 0.099_216],
		[-0.003_882, -0.048_116, 1.051_998],
	],
	deuteranopia: [
		[0.367_322, 0.860_646, -0.227_968],
		[0.280_085, 0.672_501, 0.047_413],
		[-0.011_82, 0.042_94, 0.968_881],
	],
	tritanopia: [
		[1.255_528, -0.076_749, -0.178_779],
		[-0.078_411, 0.930_809, 0.147_602],
		[0.004_733, 0.691_367, 0.3039],
	],
} satisfies Record<string, Matrix>;

/** A color of `spanStyle` or `viewStyle`. */
function read(color: string): Color {
	const parsed = parse(color);

	if (parsed === undefined) throw new Error(`${color} is no color`);

	return parsed;
}

/** A color as a person with that sight sees it. */
function seen(color: string, sight: keyof typeof SIGHTS): Color {
	const { r: red, g: green, b: blue } = lightOf(read(color));
	const [r, g, b] = SIGHTS[sight].map((row) => Math.min(1, Math.max(0, row[0] * red + row[1] * green + row[2] * blue)));

	return { mode: "lrgb", r, g, b };
}

/**
 * How different two colors look to a person with that sight. Black and white are 1 apart, and two fills beside each other
 * are told apart from about 0.02 on.
 */
export function difference(first: string, second: string, sight: keyof typeof SIGHTS): number {
	return distance(seen(first, sight), seen(second, sight));
}

/** The contrast of WCAG 2.2 between two opaque colors. */
export function contrast(first: string, second: string): number {
	return wcagContrast(first, second);
}

/** The opaque color that a translucent one gives over an opaque one. Without a color, the one under it. */
export function over(color: string | undefined, background: string): string {
	return color === undefined ? background : formatHex(blend([background, color]));
}

/** How far apart the hues of two colors that are not gray are, up to 180 degrees. */
export function hueDistance(first: string, second: string): number {
	const hue = (color: string) => oklchOf(read(color)).h ?? 0;
	const apart = Math.abs(hue(first) - hue(second));

	return Math.min(apart, 360 - apart);
}
