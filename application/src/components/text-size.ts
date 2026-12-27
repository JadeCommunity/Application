import { STACKING_SCALE } from "@jade/components/segmented-list";
import { fontScale, platform } from "nsh";

/** The text size at which short words that go with something more important stop, on a phone. HIG asks for 200 percent. */
export const MOST_SCALE = platform.desktop ? undefined : 2;

/**
 * Whether the person chose one of the large text sizes of a phone. What stands beside a title goes under it then, as in a
 * segmented list.
 */
export const isTextLarge = () => !platform.desktop && fontScale() > STACKING_SCALE;

/** How high a line of text is now that has so many points in the default size. A desktop has one size. */
export const growing = (points: number) => (platform.desktop ? points : points * fontScale());

/** The same for a text that stops at MOST_SCALE. */
export const growingShort = (points: number) =>
	MOST_SCALE === undefined ? points : points * Math.min(MOST_SCALE, fontScale());

/**
 * The style of what stands beside the first line of a text on a phone, so that it is in the middle of that line in each text
 * size. On a desktop the classes have it.
 */
export const besideLine = (points: number) => (platform.desktop ? undefined : { height: growing(points) });

/**
 * The style of a button beside the first line of a text on a phone, which is higher than that line in the default size only:
 * it goes down with the middle of the line.
 */
export const buttonBesideLine = (points: number) =>
	platform.desktop ? undefined : { marginTop: (growing(points) - points) / 2 };

/** The height of a line of the conversation that opens, in points: room for the pointer, or its text. */
export const openingLineHeight = () => Math.max(28, growing(20));
