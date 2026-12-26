import type { ReadImage, ShownImage } from "../../../sessions/shown-images";
import type { Accessor } from "nsh";

import { Image, platform, untracked } from "nsh";

import { imageElement } from "../../../sessions/shown-images";
import { createImageFile } from "../../image-file";

type PictureProperties = {
	image: ShownImage;

	/** Gets it from its host. An image that has its file needs none. */
	read?: ReadImage;

	/** Whether the host is away, which has the bytes. */
	isAway?: Accessor<boolean>;

	/** Its size and its corners, as classes. */
	class?: string;
};

/** An image that fills its place, once its file is there. What is around it shows until then. */
export function Picture(properties: PictureProperties) {
	const file = createImageFile(
		untracked(() => properties.image),
		(image) =>
			properties.read?.(image) ?? Promise.resolve({ kind: "failed", failure: { reason: "imageNotFound" as const } }),
		() => properties.isAway?.() ?? false,
	);

	return (
		<If when={file.source()}>
			{(source) => (
				<Image
					src={source()}
					sharedElement={platform.desktop ? undefined : imageElement(properties.image)}
					class={properties.class}
					style={{ objectFit: "cover" }}
					onError={file.lose}
				/>
			)}
		</If>
	);
}
