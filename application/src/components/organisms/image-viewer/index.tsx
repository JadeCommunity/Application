import type { ImageView, ReadImage, ShownImage } from "../../../sessions/shown-images";
import type { Accessor } from "nsh";

import { Button } from "@jade/components/button";
import { IconButton } from "@jade/components/icon-button";
import { checkIcon, chevronLeftIcon, chevronRightIcon, copyIcon, downloadIcon, xIcon } from "@jade/icons";
import {
	announce,
	cleanup,
	computed,
	effect,
	Image,
	keymap,
	platform,
	signal,
	Text,
	untracked,
	View,
	windowSize,
} from "nsh";
import { t } from "nsh/i18n";

import { describeImage, nameImage } from "../../../sessions/shown-images";
import { LastingDialog } from "../../atoms/lasting-dialog";
import { createImageFile } from "../../image-file";
import { imageViewerClasses } from "./classes";

/** What stays free around an image, in points: the buttons over it, its name under it, and at both sides those that turn. */
const TOP = 52;
const BOTTOM = 44;
const SIDE = 56;

/** Half of the height of a button, which stands in the middle of the window. */
const HALF_BUTTON = 14;

/** How long the button that copied says so. */
const COPIED_MILLISECONDS = 1500;

type ImageViewerProperties = {
	/** What shows, or nothing. */
	view?: ImageView;

	/** Gets an image of a session. */
	read: (session: string, image: string) => ReturnType<ReadImage>;

	/** Whether the host is away, which has the bytes. */
	isAway: Accessor<boolean>;

	onMove: (index: number) => void;
	onClose: () => void;

	/** Puts the image of a file on the clipboard, and says whether it did. */
	onCopy: (file: string) => Promise<boolean>;

	/** Lets the person save the image of a file under a name. */
	onSave: (file: string, name: string) => void;
};

/**
 * One image of a message or of a composer, as large as the window lets it be. Escape, a press beside the image and a button
 * close it, and the arrows go to the others.
 */
export function ImageViewer(properties: ImageViewerProperties) {
	const classes = () => imageViewerClasses();

	// What shows stays while the dialog fades out.
	const shown = computed<ImageView | undefined>((last) => properties.view ?? last);

	const move = (step: 1 | -1) => {
		const view = properties.view;

		if (!view) return;

		const index = view.index + step;

		if (index < 0 || index >= view.images.length) return;

		properties.onMove(index);
		announce(describeImage(view.images, index));
	};

	effect(() => {
		if (properties.view)
			cleanup(keymap.bind({ left: () => move(-1), right: () => move(1) }, { when: "always", repeat: true }));
	});

	return (
		<LastingDialog
			open={properties.view !== undefined}
			animation="fade"
			accessibilityLabel={properties.view && describeImage(properties.view.images, properties.view.index)}
			backdropClass={classes().backdrop()}
			class={classes().base()}
			onOpenChange={({ open }) => {
				if (!open) properties.onClose();
			}}
		>
			<If when={shown()}>
				{(view) => (
					<Each of={view().images.slice(view().index, view().index + 1)} key={(image) => image.identifier}>
						{(image) => (
							<LargeImage
								image={untracked(image)}
								view={view()}
								read={(identifier) => properties.read(view().session, identifier)}
								isAway={properties.isAway}
								onMove={move}
								onClose={properties.onClose}
								onCopy={properties.onCopy}
								onSave={properties.onSave}
							/>
						)}
					</Each>
				)}
			</If>
		</LastingDialog>
	);
}

type LargeImageProperties = Pick<ImageViewerProperties, "isAway" | "onClose" | "onCopy" | "onSave"> & {
	image: ShownImage;
	view: ImageView;
	read: ReadImage;
	onMove: (step: 1 | -1) => void;
};

function LargeImage(properties: LargeImageProperties) {
	const classes = () => imageViewerClasses({ touch: !platform.desktop });
	const file = createImageFile(
		untracked(() => properties.image),
		(image) => properties.read(image),
		() => properties.isAway(),
	);

	const isCopied = signal(false);
	let copied: ReturnType<typeof setTimeout> | undefined;

	cleanup(() => clearTimeout(copied));

	const name = () => nameImage(properties.view.images, properties.view.index);
	const hasOthers = () => properties.view.images.length > 1;

	const size = () => {
		const { width, height } = properties.image;
		const room = { width: windowSize().width - 2 * SIDE, height: windowSize().height - TOP - BOTTOM };

		// A small image stays as it is, because a larger one of it would only be blurred.
		const scale = Math.min(1, room.width / width, room.height / height);

		return { width: Math.round(width * scale), height: Math.round(height * scale) };
	};

	const copy = async () => {
		const source = file.source();

		if (source === undefined || !(await properties.onCopy(source))) return;

		announce(t("images.copied"));
		isCopied.set(true);
		clearTimeout(copied);
		copied = setTimeout(() => isCopied.set(false), COPIED_MILLISECONDS);
	};

	const save = () => {
		const source = file.source();

		// The dialog of the system adds the extension that the image has here.
		if (source !== undefined) properties.onSave(source, name().replace(/\.\w{1,5}$/, ""));
	};

	return (
		<View testID="imageViewer" class={classes().base()}>
			<View
				accessible={false}
				focusable={false}
				testID="imageStage"
				class={classes().stage()}
				onPress={properties.onClose}
			>
				<If
					when={file.hasFailed()}
					else={
						// A press on the image does nothing, so that it does not close by accident.
						<View accessible={false} focusable={false} testID="largeImage" style={size()} onPress={() => {}}>
							<If when={file.source()}>
								{(source) => (
									<Image
										src={source()}
										accessible
										accessibilityLabel={describeImage(properties.view.images, properties.view.index)}
										class={classes().image()}
										style={{ ...size(), objectFit: "contain" }}
										onError={file.lose}
									/>
								)}
							</If>
							<View class={classes().edge()} />
						</View>
					}
				>
					<View class={classes().failure()}>
						<Text class={classes().failureText()}>{t("images.notThere")}</Text>
						<Button label={t("images.tryAgain")} onPress={file.retry} />
					</View>
				</If>
			</View>
			<View class={classes().actions()}>
				<IconButton icon={xIcon} label={t("images.close")} tooltipAlign="end" onPress={properties.onClose} />
				<IconButton
					icon={downloadIcon}
					label={t("images.save")}
					disabled={file.source() === undefined}
					tooltipAlign="end"
					onPress={save}
				/>
				<IconButton
					icon={isCopied() ? checkIcon : copyIcon}
					label={t(isCopied() ? "images.copied" : "images.copy")}
					disabled={file.source() === undefined}
					tooltipAlign="end"
					onPress={() => void copy()}
				/>
			</View>
			<If when={hasOthers()}>
				<View class={classes().previous()} style={{ top: windowSize().height / 2 - HALF_BUTTON }}>
					<IconButton
						icon={chevronLeftIcon}
						label={t("images.previous")}
						disabled={properties.view.index === 0}
						tooltipAlign="start"
						onPress={() => properties.onMove(-1)}
					/>
				</View>
				<View class={classes().next()} style={{ top: windowSize().height / 2 - HALF_BUTTON }}>
					<IconButton
						icon={chevronRightIcon}
						label={t("images.next")}
						disabled={properties.view.index === properties.view.images.length - 1}
						tooltipAlign="end"
						onPress={() => properties.onMove(1)}
					/>
				</View>
			</If>
			<View class={classes().caption()}>
				<Text class={classes().captionText()}>{describeImage(properties.view.images, properties.view.index)}</Text>
			</View>
		</View>
	);
}
