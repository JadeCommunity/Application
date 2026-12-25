import type { ReadImage, ShownImage } from "../../../sessions/shown-images";
import type { Accessor, ViewRef } from "nsh";

import { View } from "nsh";

import { describeImage, nameImage } from "../../../sessions/shown-images";
import { ImageThumbnail } from "../image-thumbnail";
import { messageImagesClasses } from "./classes";

type MessageImagesProperties = {
	images: readonly ShownImage[];
	isOfPerson: boolean;
	read: ReadImage;

	/** Whether the host is away, which has the bytes. */
	isAway: Accessor<boolean>;

	onOpen: (index: number) => void;

	/** The person copies or saves the image of a file. */
	onCopy: (file: string) => void;
	onSave: (file: string, name: string) => void;

	/** The keyboard reached one of them. */
	onReach: (element: ViewRef) => void;
};

/** The images of a message in a row, which goes on under itself in a narrow panel. */
export function MessageImages(properties: MessageImagesProperties) {
	return (
		<View class={messageImagesClasses({ isOfPerson: properties.isOfPerson }).base()}>
			<Each of={[...properties.images]} key={(image) => image.identifier}>
				{(image, index) => (
					<ImageThumbnail
						image={image()}
						label={describeImage(properties.images, index())}
						isAlone={properties.images.length === 1}
						read={properties.read}
						isAway={properties.isAway}
						onOpen={() => properties.onOpen(index())}
						onCopy={properties.onCopy}
						onSave={(file) => properties.onSave(file, nameImage(properties.images, index()))}
						onReach={properties.onReach}
					/>
				)}
			</Each>
		</View>
	);
}
