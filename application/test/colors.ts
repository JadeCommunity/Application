/** The red, green and blue of a color as `spanStyle` and `viewStyle` give it, from 0 to 1. */
function channels(color: string): number[] {
	return [1, 3, 5].map((start) => Number.parseInt(color.slice(start, start + 2), 16) / 255);
}

/** The channels of a color as amounts of light, which add up. */
function lightOf(color: string): number[] {
	return channels(color).map((channel) => (channel <= 0.040_45 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4));
}

type Matrix = readonly (readonly [number, number, number])[];

function multiply(matrix: Matrix, values: readonly number[]): number[] {
	return matrix.map((row) => row.reduce((sum, factor, index) => sum + factor * values[index], 0));
}

/**
 * How a person sees the light of a color: with all three kinds of cones, or without one of them, after Machado, Oliveira and
 * Fernandes (2009). Without the first two kinds, red and green look alike.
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

/** A color as a person with that sight sees it, in OKLab: how light it is, then how red and how yellow. */
function seen(color: string, sight: keyof typeof SIGHTS): number[] {
	const light = multiply(SIGHTS[sight], lightOf(color)).map((channel) => Math.min(1, Math.max(0, channel)));

	const cones = multiply(
		[
			[0.412_221_47, 0.536_332_54, 0.051_445_99],
			[0.211_903_5, 0.680_699_55, 0.107_396_96],
			[0.088_302_46, 0.281_718_84, 0.629_978_7],
		],
		light,
	).map(Math.cbrt);

	return multiply(
		[
			[0.210_454_26, 0.793_617_79, -0.004_072_05],
			[1.977_998_5, -2.428_592_21, 0.450_593_71],
			[0.025_904_04, 0.782_771_77, -0.808_675_77],
		],
		cones,
	);
}

/**
 * How different two colors look to a person with that sight. Black and white are 1 apart, and two fills beside each other
 * are told apart from about 0.02 on.
 */
export function difference(first: string, second: string, sight: keyof typeof SIGHTS): number {
	const other = seen(second, sight);

	return Math.hypot(...seen(first, sight).map((value, index) => value - other[index]));
}

/** The contrast of WCAG 2.2 between two opaque colors. */
export function contrast(first: string, second: string): number {
	const luminance = (color: string) => {
		const [red, green, blue] = lightOf(color);

		return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
	};

	const [darker, lighter] = [luminance(first), luminance(second)].sort((one, other) => one - other);

	return (lighter + 0.05) / (darker + 0.05);
}

/** The opaque color that a translucent one gives over an opaque one. Without a color, the one under it. */
export function over(color: string | undefined, background: string): string {
	if (color === undefined) return background;

	const opacity = Number.parseInt(color.slice(7, 9) || "ff", 16) / 255;
	const under = channels(background);
	const mixed = channels(color).map((channel, index) => channel * opacity + under[index] * (1 - opacity));

	return `#${mixed
		.map((channel) =>
			Math.round(channel * 255)
				.toString(16)
				.padStart(2, "0"),
		)
		.join("")}`;
}

/** The hue of a color that is not gray, in degrees. */
function hue(color: string): number {
	const [, red, yellow] = seen(color, "full");

	return (Math.atan2(yellow, red) * 180) / Math.PI;
}

/** How far apart the hues of two colors are, up to 180 degrees. */
export function hueDistance(first: string, second: string): number {
	const distance = Math.abs(hue(first) - hue(second)) % 360;

	return Math.min(distance, 360 - distance);
}
