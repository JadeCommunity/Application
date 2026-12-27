import type { Theme, ThemeKind, Token } from "./theme";

/**
 * How much each color has to stand out from the surfaces under it when the person asks for more contrast. WCAG asks for 7
 * to 1 of a text in its strictest level, and Apple for a scheme with more contrast in every appearance. What is second
 * stays weaker than what is first.
 */
const TARGETS = {
	foreground: 12,
	"muted-foreground": 8.5,
	tertiary: 7,
	primary: 7,
	positive: 7,
	negative: 7,
	attention: 4.5,
	border: 3,
} as const satisfies Partial<Record<Token, number>>;

/** The surfaces of a theme that hold text. */
const SURFACES = ["background", "sidebar", "card", "muted"] as const satisfies readonly Token[];

/** The color that a stronger one goes to: away from the surfaces. */
const ENDS = { dark: 255, light: 0 } as const satisfies Record<ThemeKind, number>;

/** How many steps there are to that end. */
const STEPS = 40;

type Channels = readonly number[];

/** The red, green and blue of a color, which the contract writes as "#rrggbb". */
const read = (color: string): Channels => [1, 3, 5].map((start) => Number.parseInt(color.slice(start, start + 2), 16));

const write = (channels: Channels) => `#${channels.map((value) => value.toString(16).padStart(2, "0")).join("")}`;

/** How light a color is, as WCAG defines it. */
function luminance(channels: Channels): number {
	const [red, green, blue] = channels.map((value) => {
		const part = value / 255;

		return part <= 0.040_45 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
	});

	return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(one: number, other: number): number {
	return (Math.max(one, other) + 0.05) / (Math.min(one, other) + 0.05);
}

/**
 * A theme with the same surfaces and stronger colors on them, for a person who asks the system for more contrast. Each
 * color keeps its hue, and goes no further than it needs. A theme whose surfaces are too near to the middle does not reach
 * every target, and has the strongest that there is.
 */
export function strengthen(theme: Theme): Theme {
	const end = ENDS[theme.kind];
	const surfaces = SURFACES.map((surface) => luminance(read(theme.colors[surface])));

	const reach = (color: string, target: number) => {
		const channels = read(color);

		for (let step = 0; step < STEPS; step += 1) {
			const stronger = channels.map((value) => Math.round(value + ((end - value) * step) / STEPS));
			const light = luminance(stronger);

			if (surfaces.every((surface) => contrast(light, surface) >= target)) return write(stronger);
		}

		return write([end, end, end]);
	};

	const colors = Object.entries(TARGETS).map(([token, target]) => [token, reach(theme.colors[token], target)]);

	return { ...theme, colors: { ...theme.colors, ...Object.fromEntries(colors) } };
}
