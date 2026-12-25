import type { ComposerImages } from "../../../sessions/images";
import type { JSX } from "nsh";

import { Icon } from "@jade/components/icon";
import { imagePlusIcon } from "@jade/icons";
import { createMotion, signal, Text, View } from "nsh";
import { t } from "nsh/i18n";

import { imageDropAreaClasses } from "./classes";

/** better-motion: a surface that comes over another fades in 150 ms. */
const ENTRANCE_MILLISECONDS = 150;

type ImageDropAreaProperties = {
	images: ComposerImages;

	/** The person dropped something, and goes on to write. */
	onDrop: () => void;

	children: JSX.Element;
};

/** A screen that takes the images that the person drops on it, for the message in its composer. */
export function ImageDropArea(properties: ImageDropAreaProperties) {
	const classes = () => imageDropAreaClasses();
	const isOver = signal(false);

	return (
		<View
			testID="imageDropArea"
			class={classes().base()}
			onFileDragEnter={() => isOver.set(true)}
			onFileDragLeave={() => isOver.set(false)}
			onFileDrop={({ uris, links }) => {
				isOver.set(false);

				// A picture that a browser offers only as a link has no file to add.
				if (uris.length > 0) properties.images.addFiles(uris);

				if (uris.length === 0 && links.length > 0) properties.images.refuseLink();

				properties.onDrop();
			}}
		>
			{properties.children}
			<If when={isOver()}>
				{() => {
					const entrance = createMotion({ enter: "fadeIn", duration: ENTRANCE_MILLISECONDS });

					return (
						<View testID="imageDropTarget" class={classes().cover()} style={entrance.style}>
							<View class={classes().target()}>
								<Icon glyph={imagePlusIcon} size={24} class={classes().icon()} />
								<Text class={classes().text()}>{t("images.drop")}</Text>
							</View>
						</View>
					);
				}}
			</If>
		</View>
	);
}
