import type { ShownImage } from "../../../sessions/shown-images";

/** The room of an image that is alone in its message, in points. */
const ALONE = { width: 280, height: 220 };

/** The height of the images of a row, and between which widths each one is. */
const ROW_HEIGHT = 112;
const ROW_WIDTHS = { least: 72, most: 200 };

/** How much wider than its place an image can be that fills it. */
const MOST_CUT = 2;

/** An image that is far wider than high, or smaller, still has a place to press. */
const LEAST = 44;

/** The size of the place of an image, in points, and whether the image fills it or stands in it as it is. */
export type ThumbnailSize = { width: number; height: number; fills: boolean };

/** The place of an image in a message, which its size alone decides, so that nothing moves once its bytes are there. */
export function thumbnailSize({ width, height }: ShownImage, isAlone: boolean): ThumbnailSize {
	const box = isAlone ? ALONE : { width: Number.POSITIVE_INFINITY, height: ROW_HEIGHT };

	// A smaller image keeps its pixels, because a larger one of them would only be blurred.
	const scale = Math.min(1, box.width / width, box.height / height);
	const shown = { width: width * scale, height: height * scale };

	const place = isAlone
		? { width: Math.max(LEAST, shown.width), height: Math.max(LEAST, shown.height) }
		: { width: Math.min(ROW_WIDTHS.most, Math.max(ROW_WIDTHS.least, shown.width)), height: ROW_HEIGHT };

	// One that would lose more than half of itself shows whole, and so does one that is smaller than its place.
	const isSmaller = shown.width < place.width && shown.height < place.height;
	const isCut = shown.width > MOST_CUT * place.width;

	return { width: Math.round(place.width), height: Math.round(place.height), fills: !isSmaller && !isCut };
}
