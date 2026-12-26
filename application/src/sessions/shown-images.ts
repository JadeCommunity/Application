import type { ImageContent, MessageImageOutcome } from "jade-client";

import { t } from "nsh/i18n";

import { formatCount } from "./format";

/** An image as a message, a composer and the large view show it. */
export type ShownImage = {
	/** What names it among the images of its session. */
	identifier: string;

	/** The name of its file, when there is one to tell. */
	name?: string | null;

	/** Its size in pixels, which reserves its room before its bytes are there. */
	width: number;
	height: number;

	/** What `Image` shows it from. Without one, its host has the bytes. */
	file?: string;
};

/** Some images of a session, one of which shows large. */
export type ImageView = {
	session: string;
	images: readonly ShownImage[];
	index: number;
};

/** Gets what `Image` shows an image of a session from. */
export type ReadImage = (image: string) => Promise<MessageImageOutcome>;

export function showMessageImage({ image, width, height }: ImageContent): ShownImage {
	return { identifier: image, width, height };
}

/** The name of an image for the person: that of its file, or its place among the others. */
export function nameImage(images: readonly ShownImage[], index: number): string {
	const name = images.at(index)?.name;

	if (name) return name;

	return images.length < 2 ? t("images.one") : t("images.name", { number: formatCount(index + 1) });
}

/** Images in the place of a text, such as the title of a session whose first message has no other. */
export function nameImages(count: number): string {
	return count === 1 ? t("images.one") : t("images.several", { count: formatCount(count) });
}

/** What an image small and large have in common, so that a phone moves one into the other. */
export function imageElement(image: ShownImage): string {
	return `image-${image.identifier}`;
}

/** The name with the place, for one of several. */
export function describeImage(images: readonly ShownImage[], index: number): string {
	if (images.length < 2) return nameImage(images, index);

	const place = { position: formatCount(index + 1), count: formatCount(images.length) };
	const name = images.at(index)?.name;

	return name ? t("images.namedPlace", { name, ...place }) : t("images.place", place);
}
