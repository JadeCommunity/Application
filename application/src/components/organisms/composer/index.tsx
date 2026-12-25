import type { ComposerChoices } from "../../../sessions/choices";
import type { ComposerImages } from "../../../sessions/images";
import type { SessionRequests } from "../../../sessions/requests";
import type { ShownImage } from "../../../sessions/shown-images";
import type { ComposerArrival, Surface } from "./arrival";
import type { InputRef, LayoutAnimationAnimation, PasteEvent, ViewRef } from "nsh";

import { Field } from "@jade/components/field";
import { IconButton } from "@jade/components/icon-button";
import { imagePlusIcon } from "@jade/icons";
import { computed, effect, platform, signal, View } from "nsh";
import { t } from "nsh/i18n";

import { IMAGE_EXTENSIONS } from "../../../sessions/images";
import { DraftImages } from "../../molecules/draft-images";
import { ModePicker } from "../../molecules/mode-picker";
import { ModelPicker } from "../../molecules/model-picker";
import { ProjectPicker } from "../../molecules/project-picker";
import { RequestCard } from "../../molecules/request-card";
import { SendButton } from "../../molecules/send-button";
import { pickerSide } from "../../picker-room";
import { COMPOSER_MOVE } from "./arrival";
import { AttachmentRegion, createAttachment } from "./attachment";
import { composerClasses } from "./classes";
import { DOUBLE_PRESS_MILLISECONDS } from "./double-press";

/** What the field is made of over a transcript. Linux draws no blur, so nothing may show through there. */
const FLOATING_SURFACE = platform.select<Surface>({ ios: "glass", macos: "glass", linux: "card" }) ?? "frosted";

/** What a browser copies with a picture beside the picture itself. */
const WEB_ADDRESS = /^https?:\/\/\S+$/i;

/** Whether a file is an image by its name. Its bytes decide when it is added. */
function isImageFile(uri: string): boolean {
	return IMAGE_EXTENSIONS.includes(uri.slice(uri.lastIndexOf(".") + 1).toLowerCase());
}

/** What stands under the field, and the last line of the transcript with the space over the card, in points. */
const AROUND_CARD = 40 + 48;

/** The least that a card takes, which shows its title and its answers. */
const SMALLEST_CARD = 160;

type ComposerProperties = {
	/**
	 * The session that it writes to, or that its first message starts. A composer that takes the place of another one of
	 * the same session in the same turn moves from there to its own, as if both were one.
	 */
	session: string;

	/** The session has started. The composer lies over its transcript, and shows it through glass or a blur. */
	started: boolean;

	/** Moves the fill of the field with it, when it comes from the place of another composer. */
	arrival?: ComposerArrival;

	choices: ComposerChoices;

	/** What the agent asks. It is a card on the top edge of the field, and Return in the field never answers it (D-0140). */
	requests?: SessionRequests;

	/** The height of the screen, in points, which the card has to fit with the field. */
	room?: number;

	/** The images that wait beside the draft, which go with the message. */
	images: ComposerImages;

	/** The person opened one of them large. */
	onOpenImages: (images: readonly ShownImage[], index: number) => void;

	/** The composer gets higher by `growth` points with that motion, or lower. */
	onMove?: (growth: number, transition: LayoutAnimationAnimation) => void;

	/** What the person wrote and did not send. */
	draft: string;
	onDraftChange: (text: string) => void;

	/** Takes the focus as it shows. */
	autoFocus?: boolean;

	/** Takes the input, such as to focus it. */
	inputRef?: (input: InputRef) => void;

	/**
	 * Shows the whole draft, however long, for a text that the person did not write. Return then starts a line, and only
	 * the button sends. Without it, the field grows up to a limit and Return sends.
	 */
	wholeDraft?: boolean;

	/** What screen readers read about the draft, such as where it came from. */
	describedBy?: ViewRef;

	/** The person pressed Escape in the input. Without it, Escape takes the focus from the input. */
	onEscape?: () => void;

	/** The draft is on its way to the host. It stays until the host took it, and nothing else can go meanwhile. */
	isSending?: boolean;

	/** A message cannot be sent now. The person goes on writing, and the draft stays. */
	sendDisabled?: boolean;

	/** Takes the message. The owner of the draft clears it. */
	onSend: (text: string) => void;

	/** Ends the turn that runs. While there is one nothing is sent, and the text stays (D-0086). */
	onStop?: () => void;
};

/** The place to write, with what the session runs with in a row under it. */
export function Composer(properties: ComposerProperties) {
	let input: InputRef | undefined;
	let composing = false;
	let sendsComposed = false;
	let sentAt = 0;

	const height = signal(0);
	const focus = () => input?.focus();

	const attachment = createAttachment({
		requests: () => properties.requests,
		onMove: (growth, transition) => properties.onMove?.(growth, transition),
		onLeave: focus,
	});

	// Nobody decides about a request through a text that passes behind, so the field is as opaque as the card then.
	const surface = () => (properties.started && !attachment.card() ? FLOATING_SURFACE : "card");
	const lines = () => {
		if (properties.wholeDraft) return "all";

		return attachment.card() ? "seven" : "ten";
	};

	const hasImages = computed(() => {
		const { images, isAdding, refused } = properties.images;

		return images.length > 0 || isAdding || refused.length > 0;
	});

	const classes = () =>
		composerClasses({
			surface: surface(),
			wholeDraft: properties.wholeDraft,
			hasImages: hasImages(),
			lines: lines(),
		});

	const placement = () => pickerSide(properties.started);

	const isRunning = computed(() => properties.onStop !== undefined);
	const cannotSend = () =>
		properties.sendDisabled === true ||
		properties.isSending === true ||
		isRunning() ||
		properties.images.isAdding ||
		properties.images.problem !== undefined ||
		// An image needs no text beside it.
		(properties.draft.trim() === "" && properties.images.images.length === 0);

	// The button stops the turn from here on. A host can take a while to start it, and a double press ends after that.
	effect(() => {
		if (isRunning() && sentAt > 0) sentAt = Date.now();
	});
	const cardRoom = () => Math.max(SMALLEST_CARD, (properties.room ?? 0) - height() - AROUND_CARD);

	const send = () => {
		// The button is disabled once the draft is empty, and would take the focus of the keyboard with it.
		focus();
		sentAt = Date.now();

		// What was not added has nothing to do with the next message.
		properties.images.closeRefused();
		properties.onSend(properties.draft.trim());
	};

	const submit = () => {
		if (cannotSend()) return;

		// The draft lacks the word that an input method still composes, so the message waits until the word is in it.
		if (composing) {
			sendsComposed = true;
			input?.commitComposition();

			return;
		}

		send();
	};

	const stop = () => {
		focus();

		// The second press of a double one must not stop what the first one sent.
		if (Date.now() - sentAt > DOUBLE_PRESS_MILLISECONDS) properties.onStop?.();
	};

	/** Takes the images of the clipboard. A text goes into the field, also one that a program copied with a picture of it. */
	const paste = ({ text, files, uris }: PasteEvent) => {
		const isText = text.trim() !== "" && !WEB_ADDRESS.test(text.trim());
		const images = files.filter(({ type }) => type.startsWith("image/"));

		if (uris.some(isImageFile) || (uris.length > 0 && !isText)) {
			properties.images.addFiles(uris);

			return true;
		}

		if (images.length === 0 || (isText && uris.length === 0)) return false;

		properties.images.addPasted(images);

		return true;
	};

	const change = (text: string) => {
		properties.onDraftChange(text);

		if (!sendsComposed) return;

		sendsComposed = false;
		send();
	};

	return (
		// What passes beside a card, which is narrower, takes its presses and scrolls.
		<View class={classes().base()} style={{ pointerEvents: "box-none" }}>
			<AttachmentRegion attachment={attachment}>
				{(card) => (
					<If when={properties.requests}>
						{(requests) => (
							<RequestCard
								card={card()}
								requests={requests()}
								maxHeight={cardRoom()}
								takesAnswers={attachment.takesAnswers(card())}
								onEarlyPress={attachment.waitAgain}
								onAnswer={() => attachment.expectAnswer(true)}
								onFailure={() => attachment.expectAnswer(false)}
								onClose={attachment.close}
							/>
						)}
					</If>
				)}
			</AttachmentRegion>
			<View onLayout={({ bounds }) => height.set(bounds.size.height)}>
				<Field
					value={properties.draft}
					label={t("composer.prompt.label")}
					describedBy={properties.describedBy}
					start={
						<If when={hasImages()}>
							<DraftImages
								images={properties.images}
								model={properties.choices.model?.model?.name}
								onOpen={properties.onOpenImages}
								onLeave={focus}
							/>
						</If>
					}
					placeholder={t(isRunning() ? "composer.prompt.next" : "composer.prompt.placeholder")}
					end={
						<View class={classes().buttons()}>
							<IconButton
								icon={imagePlusIcon}
								label={t("images.add")}
								// Under the button it would cover the row of the composer.
								tooltipPlacement="top"
								onPress={() => {
									properties.images.pick();
									focus();
								}}
							/>
							<SendButton
								stops={isRunning()}
								sending={properties.isSending === true}
								disabled={cannotSend()}
								onSend={submit}
								onStop={stop}
							/>
						</View>
					}
					testID="composer"
					sharedElement={properties.session}
					sharedTransition={COMPOSER_MOVE}
					class={classes().field()}
					style={properties.arrival?.fill(surface())}
					inputClass={classes().prompt()}
					autoFocus={properties.autoFocus}
					ref={(element) => {
						input = element;
						properties.inputRef?.(element);
					}}
					multiline
					returnStartsLine={properties.wholeDraft}
					onChange={change}
					onPaste={paste}
					onComposingChange={(isComposing) => (composing = isComposing)}
					onEscape={properties.onEscape}
					onSubmit={submit}
				/>
			</View>
			<View
				testID="composerFoot"
				sharedElement={`${properties.session}-foot`}
				sharedTransition={COMPOSER_MOVE}
				class={classes().foot()}
			>
				<If when={properties.choices.project}>
					{(choice) => <ProjectPicker choice={choice()} placement={placement()} onPick={focus} />}
				</If>
				<View class={classes().choices()}>
					<If when={properties.choices.model}>
						{(choice) => <ModelPicker choice={choice()} placement={placement()} />}
					</If>
					<If when={properties.choices.mode}>
						{(choice) => <ModePicker choice={choice()} placement={placement()} onPick={focus} />}
					</If>
				</View>
			</View>
		</View>
	);
}
