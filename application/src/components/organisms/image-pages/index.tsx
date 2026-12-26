import type { ImageView, ReadImage, ShownImage } from "../../../sessions/shown-images";
import type { Accessor, HeaderItem, Point, PressEvent, ScrollRef } from "nsh";

import { Button } from "@jade/components/button";
import { IconButton } from "@jade/components/icon-button";
import { checkIcon, copyIcon, shareIcon } from "@jade/icons";
import {
	announce,
	cleanup,
	computed,
	effect,
	Image,
	safeAreaInsets,
	Scroll,
	signal,
	Text,
	untracked,
	View,
	windowSize,
} from "nsh";
import { Carousel, CarouselContent, CarouselItem, NavPage } from "nsh/base";
import { t } from "nsh/i18n";

import { describeImage, imageElement, nameImage } from "../../../sessions/shown-images";
import { ImagePlace } from "../../atoms/image-place";
import { HAS_SYSTEM_BUTTONS } from "../../header-items";
import { createImageFile } from "../../image-file";
import { createSoftEdges } from "../../soft-edges";
import { imagePagesClasses } from "./classes";

/** How far two fingers make an image larger at least. A larger one goes on until each of its pixels is one of the screen. */
const LEAST_ZOOM = 3;

/** How far a double press makes it larger, to read a text in it. */
const PRESS_ZOOM = 2.5;

/** How long a press waits for a second one. */
const DOUBLE_PRESS_MILLISECONDS = 250;

/** How long the button that copied says so. */
const COPIED_MILLISECONDS = 1500;

type ImagePagesProperties = {
	/** What shows, or nothing once the page goes. */
	view?: ImageView;

	/** Gets an image of a session. */
	read: (session: string, image: string) => ReturnType<ReadImage>;

	/** Whether the host is away, which has the bytes. */
	isAway: Accessor<boolean>;

	onMove: (index: number) => void;

	/** Puts the image of a file on the clipboard, and says whether it did. */
	onCopy: (file: string) => Promise<boolean>;

	/** Opens what the system does with the image of a file, such as to save it. */
	onSave: (file: string, name: string) => void;
};

/**
 * The images of a message or of a composer on a phone, a page for each. It comes out of the small image that opened it and
 * goes back into it, and a finger turns the pages, makes an image larger and puts it away, all as in the photos of the
 * system. A press leaves only the image.
 */
export function ImagePages(properties: ImagePagesProperties) {
	const isBare = signal(false);
	const isCopied = signal(false);
	const classes = () => imagePagesClasses({ isBare: isBare() });
	const insets = safeAreaInsets();

	// The system fades what is under the header for the pages, and for the image of one that is larger than it.
	const edges = createSoftEdges();
	let copied: ReturnType<typeof setTimeout> | undefined;

	cleanup(() => clearTimeout(copied));

	// The page moves away after what it shows is gone.
	const view = computed<ImageView | undefined>((last) => properties.view ?? last);
	const images = () => view()?.images ?? [];
	const index = () => view()?.index ?? 0;
	const current = () => images().at(index());

	const read: ReadImage = (image) => properties.read(untracked(view)?.session ?? "", image);

	/** Does something with the file of the image that shows, which its page has already unless it did not come. */
	const withFile = async (act: (file: string) => unknown) => {
		const image = current();

		if (!image) return;

		if (image.file !== undefined) return act(image.file);

		const outcome = await read(image.identifier);

		if (outcome.kind !== "failed") act(outcome.file);
	};

	const copy = () =>
		withFile(async (file) => {
			if (!(await properties.onCopy(file))) return;

			announce(t("images.copied"));
			isCopied.set(true);
			clearTimeout(copied);
			copied = setTimeout(() => isCopied.set(false), COPIED_MILLISECONDS);
		});

	const share = () =>
		withFile((file) => {
			// The system adds the extension that the image has.
			properties.onSave(file, nameImage(images(), index()).replace(/\.\w{1,5}$/, ""));
		});

	/** The small image that the page comes from and goes back to. */
	const origin = () => {
		const image = current();

		return image && imageElement(image);
	};

	const items = (): HeaderItem[] => [
		{ key: "share", systemItem: "share", label: t("images.share"), onPress: () => void share() },
		{
			key: "copy",
			symbol: isCopied() ? "checkmark" : "doc.on.doc",
			label: t(isCopied() ? "images.copied" : "images.copy"),
			onPress: () => void copy(),
		},
	];

	return (
		<NavPage
			testID="imagePages"
			title={describeImage(images(), index())}
			headerTransparent
			headerVisible={!isBare()}
			statusBar={{ hidden: isBare(), animated: true }}
			animation={HAS_SYSTEM_BUTTONS ? "default" : "shared"}
			ios={{ headerRightItems: items(), zoomTransition: origin() }}
			headerRight={
				HAS_SYSTEM_BUTTONS ? undefined : (
					<View class={classes().actions()}>
						<IconButton
							icon={isCopied() ? checkIcon : copyIcon}
							label={t(isCopied() ? "images.copied" : "images.copy")}
							onPress={() => void copy()}
						/>
						<IconButton icon={shareIcon} label={t("images.share")} onPress={() => void share()} />
					</View>
				)
			}
		>
			<View class={classes().base()}>
				<Carousel
					index={index()}
					accessibilityLabel={t("images.files")}
					class={classes().pages()}
					onChange={({ index: next }) => properties.onMove(next)}
				>
					<CarouselContent ref={edges.keep} class={classes().track()}>
						<Each of={[...images()]} key={(image) => image.identifier}>
							{(image, place) => (
								<CarouselItem accessibilityLabel={describeImage(images(), place())} class={classes().page()}>
									{/* Those beside the one that shows are there before a finger brings them. */}
									<If when={Math.abs(place() - index()) <= 1}>
										<ImagePage
											image={untracked(image)}
											label={describeImage(images(), place())}
											isCurrent={place() === index()}
											read={read}
											isAway={properties.isAway}
											onPress={() => isBare.update((bare) => !bare)}
										/>
									</If>
								</CarouselItem>
							)}
						</Each>
					</CarouselContent>
				</Carousel>
				<View
					ios={edges.over("top")}
					class={classes().header()}
					style={{ height: insets().top, pointerEvents: "none" }}
				/>
			</View>
		</NavPage>
	);
}

type ImagePageProperties = {
	image: ShownImage;
	label: string;

	/** Whether it is the page that shows. Another one goes back to its size. */
	isCurrent: boolean;

	read: ReadImage;
	isAway: Accessor<boolean>;

	/** One press, which no second one followed. */
	onPress: () => void;
};

/** An image over the whole page, which two fingers or a double press make larger. */
function ImagePage(properties: ImagePageProperties) {
	const classes = () => imagePagesClasses();
	const room = signal(untracked(windowSize));
	const zoom = signal(1);
	const insets = safeAreaInsets();
	const edges = createSoftEdges();
	let scroller: ScrollRef | undefined;
	let press: ReturnType<typeof setTimeout> | undefined;

	cleanup(() => clearTimeout(press));

	const file = createImageFile(
		untracked(() => properties.image),
		(image) => properties.read(image),
		() => properties.isAway(),
	);

	const size = () => {
		const { width, height } = properties.image;

		// A small image stays as it is, because a larger one of it would only be blurred.
		const scale = Math.min(1, room().width / width, room().height / height);

		return { width: Math.round(width * scale), height: Math.round(height * scale) };
	};

	const mostZoom = () => Math.max(LEAST_ZOOM, properties.image.width / Math.max(1, size().width));

	effect(() => {
		if (!properties.isCurrent) scroller?.zoomTo({ scale: 1, animated: false });
	});

	const pressed = ({ clickCount }: PressEvent, point?: Point) => {
		// Without a finger it is VoiceOver, for which the buttons stay.
		if (clickCount === 0) return;

		if (press === undefined) {
			press = setTimeout(() => {
				press = undefined;
				properties.onPress();
			}, DOUBLE_PRESS_MILLISECONDS);

			return;
		}

		clearTimeout(press);
		press = undefined;
		scroller?.zoomTo({ scale: zoom() > 1 ? 1 : PRESS_ZOOM, ...point, animated: true });
	};

	return (
		<View
			accessible={false}
			focusable={false}
			class={classes().zoom()}
			onLayout={({ bounds }) => room.set(bounds.size)}
			onPress={(event) => pressed(event)}
		>
			<If
				when={file.hasFailed()}
				else={
					<Scroll
						ref={(element) => {
							scroller = element;
							edges.keep(element);
						}}
						maximumZoomScale={mostZoom()}
						centerContent
						scrollbar={false}
						class={classes().zoom()}
						onScroll={({ zoomScale }) => zoom.set(zoomScale)}
					>
						<View style={size()}>
							<If when={properties.isCurrent}>
								<ImagePlace name={imageElement(properties.image)} isLarge />
							</If>
							<If when={file.source()}>
								{(source) => (
									<Image
										src={source()}
										testID="largeImage"
										accessible
										accessibilityLabel={properties.label}
										sharedElement={
											HAS_SYSTEM_BUTTONS || !properties.isCurrent ? undefined : imageElement(properties.image)
										}
										style={{ ...size(), objectFit: "contain" }}
										onPress={(event) => pressed(event, event.position)}
										onError={file.lose}
									/>
								)}
							</If>
						</View>
					</Scroll>
				}
			>
				<View class={classes().failure()}>
					<Text class={classes().failureText()}>{t("images.notThere")}</Text>
					<Button label={t("images.tryAgain")} onPress={file.retry} />
				</View>
			</If>
			{/* A larger image passes under the header, and fades out there. */}
			<View
				ios={edges.over("top")}
				class={classes().header()}
				style={{ height: insets().top, pointerEvents: "none" }}
			/>
		</View>
	);
}
