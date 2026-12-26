import type { ReadImage, ShownImage } from "../../../sessions/shown-images";
import type { Accessor, ViewRef } from "nsh";
import type { MenuButtonItem } from "nsh/base";

import { Icon } from "@jade/components/icon";
import { Tooltip } from "@jade/components/tooltip";
import { copyIcon, downloadIcon, imageOffIcon } from "@jade/icons";
import { Image, platform, Text, untracked, View } from "nsh";
import { Button, ContextMenu, MenuItem } from "nsh/base";
import { t } from "nsh/i18n";

import { imageElement } from "../../../sessions/shown-images";
import { ImagePlace } from "../../atoms/image-place";
import { createImageFile } from "../../image-file";
import { imageThumbnailClasses } from "./classes";
import { thumbnailSize } from "./size";

type ImageThumbnailProperties = {
	image: ShownImage;

	/** Its name, with its place among several. */
	label: string;

	/** The message has no other image, so this one can be larger. */
	isAlone: boolean;

	read: ReadImage;

	/** Whether the host is away, which has the bytes. */
	isAway: Accessor<boolean>;

	onOpen: () => void;

	/** The person copies or saves the image, which its file names. */
	onCopy: (file: string) => void;
	onSave: (file: string) => void;

	/** The keyboard reached it. */
	onReach: (element: ViewRef) => void;
};

/** An image of a message, small and in the room that its size reserves. A press opens it large. */
export function ImageThumbnail(properties: ImageThumbnailProperties) {
	let element: ViewRef | undefined;

	const classes = () => imageThumbnailClasses();
	const size = () => thumbnailSize(properties.image, properties.isAlone);

	// The bytes of an image never change, so it is read once for as long as it is drawn.
	const file = createImageFile(
		untracked(() => properties.image),
		(image) => properties.read(image),
		() => properties.isAway(),
	);

	const label = () => (file.hasFailed() ? t("images.failed", { name: properties.label }) : properties.label);

	const withFile = (act: (source: string) => void) => {
		const source = file.source();

		if (source !== undefined) act(source);
	};

	/** What the menu of the system has, which a finger that stays on the image opens. */
	const phoneItems = (): MenuButtonItem[] => [
		{ id: "copy", label: t("images.copy"), icon: "doc.on.doc" },
		{ id: "share", label: t("images.share"), icon: "square.and.arrow.up" },
	];

	return (
		<ContextMenu
			popupClass={classes().menu()}
			popupEndingClass={classes().menuEnding()}
			disabled={file.source() === undefined}
			items={platform.desktop ? undefined : phoneItems()}
			onSelect={({ id }) => withFile(id === "copy" ? properties.onCopy : properties.onSave)}
			trigger={
				<Button
					ref={(button) => (element = button)}
					testID="messageImage"
					accessibilityLabel={label()}
					// The image itself says what it is, and the icon in its place does not.
					tooltip={<Tooltip label={label()} disabled={!file.hasFailed()} />}
					class={classes().base()}
					style={{ width: size().width, height: size().height }}
					onFocusIn={() => {
						if (element) properties.onReach(element);
					}}
					onPress={() => (file.hasFailed() ? file.retry() : properties.onOpen())}
				>
					<If when={file.hasFailed() ? undefined : file.source()}>
						{(source) => (
							<Image
								src={source()}
								sharedElement={platform.desktop ? undefined : imageElement(properties.image)}
								class={classes().image()}
								style={{
									width: size().width,
									height: size().height,
									objectFit: size().fills ? "cover" : "scale-down",
								}}
								onError={file.lose}
							/>
						)}
					</If>
					<ImagePlace name={imageElement(properties.image)} fills={size().fills} />
					<If when={file.hasFailed()}>
						<Icon glyph={imageOffIcon} class={classes().failed()} />
					</If>
					<View class={classes().edge()} />
				</Button>
			}
		>
			<MenuItem class={classes().menuItem()} onSelect={() => withFile(properties.onCopy)}>
				<Icon glyph={copyIcon} size={14} class={classes().menuIcon()} />
				<Text class={classes().menuText()}>{t("images.copy")}</Text>
			</MenuItem>
			<MenuItem class={classes().menuItem()} onSelect={() => withFile(properties.onSave)}>
				<Icon glyph={downloadIcon} size={14} class={classes().menuIcon()} />
				<Text class={classes().menuText()}>{t("images.save")}</Text>
			</MenuItem>
		</ContextMenu>
	);
}
