/** The red, green and blue of a color as `spanStyle` and `viewStyle` give it, from 0 to 1. */
function channels(color: string): number[] {
	return [1, 3, 5].map((start) => Number.parseInt(color.slice(start, start + 2), 16) / 255);
}

/** The contrast of WCAG 2.2 between two opaque colors. */
export function contrast(first: string, second: string): number {
	const luminance = (color: string) => {
		const [red, green, blue] = channels(color).map((channel) =>
			channel <= 0.040_45 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
		);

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
	const [red, green, blue] = channels(color);

	return (Math.atan2(Math.sqrt(3) * (green - blue), 2 * red - green - blue) * 180) / Math.PI;
}

/** How far apart the hues of two colors are, up to 180 degrees. */
export function hueDistance(first: string, second: string): number {
	const distance = Math.abs(hue(first) - hue(second)) % 360;

	return Math.min(distance, 360 - distance);
}
