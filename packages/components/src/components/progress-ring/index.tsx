import { Canvas, createAnimatedValue, effect, reduceMotion, token, untracked } from "nsh";

import { progressRingClasses } from "./classes";

/**
 * The ring is as large and as heavy to the eye as an `Icon` of 16 points beside it, whose glyph leaves a margin around it.
 */
const SIZE = 14;
const STROKE_WIDTH = 1.5;

/** How strong the ring is under the part that is filled. */
const TRACK_OPACITY = 0.15;

/** The dashes of a ring without a part, with a gap as long as a dash between two of them. */
const DASH_COUNT = 10;

/** Where the fill starts, which is the top. A canvas measures its angles from the right. */
const TOP = -Math.PI / 2;

const FILL_MILLISECONDS = 400;

type ProgressRingProperties = {
	/** The part that is filled, from 0 to 1. Without it the ring is dashed, because nobody knows the part. */
	part?: number;

	/** Fills it in the attention color. The view around it has to say the same in words. */
	attention?: boolean;

	/** The size of the ring from edge to edge. Without it, that of an `Icon` beside it. */
	size?: number;

	/** Where the ring sits in its parent, as classes of layout. */
	class?: string;
};

/**
 * A small ring that fills clockwise from its top, and goes to each new part with a motion. Screen readers skip it, so the
 * view around it has to say the part.
 */
export function ProgressRing(properties: ProgressRingProperties) {
	const classes = () => progressRingClasses();
	const size = () => properties.size ?? SIZE;
	const part = () => properties.part ?? 0;

	let filled = untracked(part);
	const fill = createAnimatedValue(filled);

	effect(() => {
		const next = part();

		if (next === filled) return;

		filled = next;

		if (untracked(reduceMotion)) return fill.set(next);

		void fill.timing(next, { duration: FILL_MILLISECONDS, easing: "easeOut" });
	});

	return (
		<Canvas
			accessibilityElementsHidden
			class={classes().base({ class: properties.class })}
			style={{ width: size(), height: size() }}
			draw={(drawing, { width }) => {
				const middle = width / 2;
				const radius = middle - STROKE_WIDTH / 2;
				const isKnown = properties.part !== undefined;

				drawing.lineWidth = STROKE_WIDTH;
				drawing.beginPath();
				drawing.arc(middle, middle, radius, 0, 2 * Math.PI);

				if (!isKnown) {
					const dash = (Math.PI * radius) / DASH_COUNT;

					drawing.setLineDash([dash, dash]);
					drawing.strokeStyle = token("tertiary");
					drawing.stroke();

					return;
				}

				drawing.globalAlpha = TRACK_OPACITY;
				drawing.strokeStyle = token("foreground");
				drawing.stroke();

				// The ends of the fill are flat, because round ones would close a ring that is almost full.
				drawing.globalAlpha = 1;
				drawing.strokeStyle = token(properties.attention ? "attention" : "muted-foreground");
				drawing.beginPath();
				drawing.arc(middle, middle, radius, TOP, fill.mul(2 * Math.PI).add(TOP));
				drawing.stroke();
			}}
		/>
	);
}
