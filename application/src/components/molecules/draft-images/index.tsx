import type { ComposerImages, RefusedImage } from "../../../sessions/images";
import type { ReadImage, ShownImage } from "../../../sessions/shown-images";
import type { Accessor, ViewRef } from "nsh";

import { createEdgeFade } from "@jade/components/edge-fade";
import { Icon } from "@jade/components/icon";
import { IconButton } from "@jade/components/icon-button";
import { Tooltip } from "@jade/components/tooltip";
import { triangleAlertIcon, xIcon } from "@jade/icons";
import {
	announce,
	cleanup,
	computed,
	createMotion,
	effect,
	inputModality,
	keymap,
	Scroll,
	Text,
	untracked,
	View,
} from "nsh";
import { Button } from "nsh/base";
import { t } from "nsh/i18n";

import { formatCount } from "../../../sessions/format";
import { describeImage, imageElement } from "../../../sessions/shown-images";
import { ImagePlace } from "../../atoms/image-place";
import { Picture } from "../../atoms/picture";
import { draftImagesClasses } from "./classes";

/** More images than the row has room for fade out at its end, over this many points. */
const FADE = 24;

/** What was refused gets a line each, up to this many. */
const REFUSED_LINES = 3;

/** An image that is there sooner than this shows no sign of waiting for it, which would only flash. */
const ADDING_DELAY_MILLISECONDS = 150;

type DraftImagesProperties = {
	images: ComposerImages;

	/** The name of the model that the message goes to. */
	model?: string;

	/** Gets the images of a message that the host has already, and says whether it is away. */
	read?: ReadImage;
	isAway?: Accessor<boolean>;

	onOpen: (images: readonly ShownImage[], index: number) => void;

	/** What had the keyboard or a press is gone, and the caret would be nowhere. */
	onLeave: () => void;
};

function explainRefusal({ reason, name }: RefusedImage): string {
	return t(`images.refused.${reason}`, { name: name ?? t("images.pasted") });
}

/**
 * The images that wait over the text of a composer, each with a button that takes it away. What cannot be sent says why
 * here, and what to do about it, before the person sends.
 */
export function DraftImages(properties: DraftImagesProperties) {
	const classes = () => draftImagesClasses();
	const shown = computed(() => properties.images.images);
	const removals = new Map<string, ViewRef>();
	const fade = createEdgeFade("horizontal", FADE);

	const problem = computed(() => {
		const { problem: found } = properties.images;
		const model = properties.model ?? t("images.problems.model");

		if (!found) return undefined;

		if (found.kind !== "typeNotTaken") return t(`images.problems.${found.kind}`, { model });

		// As people name it, such as GIF.
		const type = found.mediaType.slice(found.mediaType.indexOf("/") + 1).toUpperCase();

		return t("images.problems.typeNotTaken", { model, type });
	});

	const refusals = computed(() => {
		const { refused } = properties.images;
		const more = refused.length - REFUSED_LINES;
		const lines = refused.slice(0, REFUSED_LINES).map(explainRefusal);

		return more > 0 ? [...lines, t("images.refused.more", { count: formatCount(more) })] : lines;
	});

	// A live region that comes together with its text would say nothing.
	effect(() => {
		const texts = [...refusals(), problem()].filter((text) => text !== undefined);

		if (texts.length > 0) untracked(() => announce(texts.join(" ")));
	});

	const remove = (image: ShownImage) => {
		const { images } = properties.images;
		const index = images.indexOf(image);
		const next = images.at(index + 1) ?? images.at(index - 1);

		properties.images.remove(image);

		// The keyboard goes on with the next image, and the pointer gives the caret back to the text.
		if (images.length < 2 || inputModality() !== "keyboard" || !next) return properties.onLeave();

		queueMicrotask(() => removals.get(next.identifier)?.focus());
	};

	return (
		<View testID="draftImages" class={classes().base()}>
			<If when={properties.images.images.length > 0 || properties.images.isAdding}>
				<Scroll
					horizontal
					scrollbar={false}
					scrollable={fade.scrollable()}
					// With the keyboard of a phone up, a press would only take that away.
					keyboardShouldPersistTaps="handled"
					fadingEdgeLength={fade.length}
					style={{ maskImage: fade.mask() }}
					onLayout={({ bounds }) => fade.setViewport(bounds.size)}
					onScroll={({ offset }) => fade.scrolled(offset)}
					class={classes().row()}
				>
					<View class={classes().rowContent()} onLayout={({ bounds }) => fade.setContent(bounds.size)}>
						<Each of={[...shown()]} key={(image) => image.identifier}>
							{(image, index) => {
								const { identifier } = image();
								const label = () => describeImage(shown(), index());
								const removeTooltip = <Tooltip label={t("images.removeAction")} placement="top" />;

								// Delete belongs to the image only while the keyboard is on it.
								let unbind = () => {};

								cleanup(() => {
									unbind();
									removals.delete(identifier);
								});

								return (
									<View
										onFocusIn={() => {
											unbind = keymap.bind({ backspace: () => remove(image()), delete: () => remove(image()) });
										}}
										onFocusOut={() => unbind()}
									>
										<Button
											testID="draftImage"
											accessibilityLabel={label()}
											class={classes().image()}
											onPress={() => properties.onOpen(shown(), index())}
										>
											<Picture
												image={image()}
												read={properties.read}
												isAway={properties.isAway}
												class={classes().picture()}
											/>
											<ImagePlace name={imageElement(image())} fills />
											<View class={classes().edge()} />
										</Button>
										<Button
											ref={(element) => removals.set(identifier, element)}
											accessibilityLabel={t("images.remove", { name: label() })}
											tooltip={removeTooltip}
											hitSlop={2}
											class={classes().remove()}
											onPress={() => remove(image())}
										>
											<Icon glyph={xIcon} size={12} class={classes().removeIcon()} />
										</Button>
									</View>
								);
							}}
						</Each>
						<If when={properties.images.isAdding}>
							{() => {
								const entrance = createMotion({ enter: "fadeIn", delay: ADDING_DELAY_MILLISECONDS });

								return (
									<View
										accessible
										accessibilityLabel={t("images.adding")}
										class={classes().adding()}
										style={entrance.style}
									>
										<View class={classes().ring()} />
									</View>
								);
							}}
						</If>
					</View>
				</Scroll>
			</If>
			<If when={refusals().length > 0}>
				<View testID="refusedImages" class={classes().notice()}>
					<Icon glyph={triangleAlertIcon} size={14} class={classes().noticeIcon()} />
					<View class={classes().noticeTexts()}>
						<Each of={refusals()}>{(text) => <Text class={classes().noticeText()}>{text()}</Text>}</Each>
					</View>
					<IconButton
						icon={xIcon}
						label={t("images.refused.close")}
						class={classes().noticeClose()}
						onPress={() => {
							properties.images.closeRefused();
							properties.onLeave();
						}}
					/>
				</View>
			</If>
			<If when={problem()}>
				{(text) => (
					<View testID="imagesProblem" class={classes().notice()}>
						<Icon glyph={triangleAlertIcon} size={14} class={classes().noticeIcon()} />
						<View class={classes().noticeTexts()}>
							<Text class={classes().noticeText()}>{text()}</Text>
						</View>
					</View>
				)}
			</If>
		</View>
	);
}
