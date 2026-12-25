import type { ComposerChoices } from "../../../sessions/choices";
import type { ComposerImages } from "../../../sessions/images";
import type { SessionQueue } from "../../../sessions/queue";
import type { SessionRequests } from "../../../sessions/requests";
import type { ReadImage, ShownImage } from "../../../sessions/shown-images";
import type { ComposerArrival, Surface } from "./arrival";
import type { InputRef, LayoutAnimationAnimation, PasteEvent, ViewRef } from "nsh";

import { Field } from "@jade/components/field";
import { IconButton } from "@jade/components/icon-button";
import { imagePlusIcon } from "@jade/icons";
import { computed, effect, platform, signal, View } from "nsh";
import { t } from "nsh/i18n";

import { IMAGE_EXTENSIONS } from "../../../sessions/images";
import { DOUBLE_PRESS_MILLISECONDS } from "../../double-press";
import { FamilyToolsContext } from "../../family/context";
import { FamilyCard, hasFamily } from "../../family/family-card";
import { StopAllButton } from "../../family/stop-all-button";
import { DraftImages } from "../../molecules/draft-images";
import { EditNotice } from "../../molecules/edit-notice";
import { ModePicker } from "../../molecules/mode-picker";
import { ModelPicker } from "../../molecules/model-picker";
import { ProjectPicker } from "../../molecules/project-picker";
import { PromptQueue } from "../../molecules/prompt-queue";
import { RequestCard } from "../../molecules/request-card";
import { SendButton } from "../../molecules/send-button";
import { StopButton } from "../../molecules/stop-button";
import { pickerSide } from "../../picker-room";
import { COMPOSER_MOVE } from "./arrival";
import { AttachmentRegion, createAttachment } from "./attachment";
import { composerClasses } from "./classes";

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

/** The rows of the queue take this part of what the field leaves of the screen, within these limits, in points. */
const QUEUE_SHARE = 0.45;
const QUEUE_HEIGHTS = { least: 76, most: 264 };

/** The rows of the sessions that this one started, which are more often looked at than those of the queue. */
const FAMILY_SHARE = 0.6;
const FAMILY_HEIGHTS = { least: 76, most: 380 };

/** The line of the card of the sessions that is always there, with its edge. */
const HEAD = 39;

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

	/** Ends the turn, and those of the sessions that it started, when some of them work. */
	stopAll?: { count: number; run: () => void };

	/** What waits for the turn to end, in rows on the top edge of the field. The person changes one in the field itself. */
	queue?: SessionQueue;

	/** Whether the host has brought the session, with its queue. */
	isLoaded?: boolean;

	/** What did not happen last with the queue, in words. */
	queueProblem?: string;
	onCloseQueueProblem?: () => void;

	/** Gets the images of the queue, which the host has. */
	readImage?: ReadImage;

	/** The height of the screen, in points, which the card has to fit with the field. */
	room?: number;

	/** The images that wait beside the draft, which go with the message. */
	images: ComposerImages;

	/** The person opened one of them large. */
	onOpenImages: (images: readonly ShownImage[], index: number) => void;

	/** The composer gets higher by `growth` points, or lower, with that motion or at once. */
	onMove?: (growth: number, transition?: LayoutAnimationAnimation) => void;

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

	/** Ends the turn that runs. While there is one, a message waits for its end (D-0158). */
	onStop?: () => void;
};

/** The place to write, with what the session runs with in a row under it. */
export function Composer(properties: ComposerProperties) {
	let input: InputRef | undefined;
	let composing = false;
	let sendsComposed = false;
	let sentAt = 0;

	const familyTools = FamilyToolsContext();
	const height = signal(0);
	const queueHeight = signal(0);
	const familyHeight = signal(0);

	/** Whether the sessions that this one started show here, and not in the list or in the panel. */
	const showsFamily = computed(
		() => properties.started && familyTools.way() === "composer" && hasFamily(familyTools, properties.session),
	);
	const focus = () => input?.focus();

	/** The prompt of the queue that the field has. What the person wrote before waits behind it. */
	const edit = computed(() => properties.queue?.edit);
	const draft = () => edit()?.text ?? properties.draft;
	const images = () => edit()?.images ?? properties.images;

	let focusQueue: (() => void) | undefined;
	let focusFamily: (() => void) | undefined;

	const readQueued: ReadImage = (image) =>
		properties.readImage?.(image) ?? Promise.resolve({ kind: "failed", failure: { reason: "imageNotFound" } });

	const attachment = createAttachment({
		requests: () => properties.requests,
		onMove: (growth, transition) => properties.onMove?.(growth, transition),
		onLeave: focus,
	});

	// Nobody decides about a request through a text that passes behind, so the field is as opaque as the card then.
	const surface = () => (properties.started && !attachment.card() ? FLOATING_SURFACE : "card");
	const hasQueue = computed(() => (properties.queue?.prompts.length ?? 0) > 0);
	const lines = () => {
		if (properties.wholeDraft) return "all";

		return attachment.card() || hasQueue() ? "seven" : "ten";
	};

	const hasImages = computed(() => {
		const { images: waiting, isAdding, refused } = images();

		return waiting.length > 0 || isAdding || refused.length > 0;
	});

	const classes = () =>
		composerClasses({
			surface: surface(),
			wholeDraft: properties.wholeDraft,
			hasTop: hasImages() || edit() !== undefined,
			lines: lines(),
		});

	const placement = () => pickerSide(properties.started);

	const isRunning = computed(() => properties.onStop !== undefined);
	const isBusy = () => (edit() ? edit()?.isSaving === true : properties.isSending === true);

	// Its own value, because the choices that it follows are new with each piece of an answer.
	const cannotSend = computed(
		() =>
			properties.sendDisabled === true ||
			isBusy() ||
			images().isAdding ||
			edit()?.isKnown === false ||
			// A prompt that waits can keep them, because the person can pick another model until it goes.
			(edit() === undefined && images().problem !== undefined) ||
			// An image needs no text beside it.
			(draft().trim() === "" && images().images.length === 0),
	);

	const takesImages = computed(() => images().takesMore);

	// A button to stop the turn comes with that. A host can take a while to start it, and a double press ends after that.
	effect(() => {
		if (isRunning() && sentAt > 0) sentAt = Date.now();
	});

	/** What the field holds: the draft, a prompt of the queue, or the text of one that left. */
	const held = computed(() => `${edit()?.identifier ?? ""}/${edit()?.ending ?? ""}`);
	let changedAt = 0;
	let wasHeld = held();

	// The field gets another text, also by itself when a turn ends, and a press that was meant for the one before sends
	// nothing. The caret goes where the person writes on.
	effect(() => {
		if (held() === wasHeld) return;

		wasHeld = held();
		changedAt = Date.now();
		queueMicrotask(() => input?.setSelection(draft().length));
	});

	/** What the field and the row under it leave of the screen, in points. */
	const freeRoom = () =>
		(properties.room ?? 0) - height() - AROUND_CARD - (showsFamily() && isBehindCard() ? familyHeight() : 0);
	const cardRoom = () => Math.max(SMALLEST_CARD, freeRoom() - queueHeight());

	const isBehindCard = () => attachment.isOpen() && attachment.card() !== undefined;
	const queueRoom = () => {
		const { least, most } = QUEUE_HEIGHTS;
		const share = Math.min(most, QUEUE_SHARE * freeRoom());

		return Math.max(least, isBehindCard() ? Math.min(share, freeRoom() - SMALLEST_CARD - least) : share);
	};

	/** A request keeps the height that it has, because the person decides by what it shows. */
	const requestHeight = () => Math.max(SMALLEST_CARD, attachment.height() ?? 0);

	/** The rows of the sessions take a part of what the field and the other cards leave. */
	const familyRoom = () => {
		const { least, most } = FAMILY_HEIGHTS;
		const free = (properties.room ?? 0) - height() - AROUND_CARD - queueHeight();

		return Math.max(least, Math.min(most, isBehindCard() ? free - requestHeight() - HEAD : FAMILY_SHARE * free));
	};

	const upFromField = () => {
		if (edit()) return undefined;

		if (hasQueue()) return () => focusQueue?.();

		return showsFamily() ? () => focusFamily?.() : undefined;
	};

	const send = () => {
		if (Date.now() - changedAt < DOUBLE_PRESS_MILLISECONDS) return;

		// The button is disabled once the draft is empty, and would take the focus of the keyboard with it.
		focus();

		const change = edit();

		if (change) return change.save();

		sentAt = Date.now();

		// What was not added has nothing to do with the next message.
		properties.images.closeRefused();
		properties.onSend(properties.draft.trim());
	};

	const action = () => {
		const change = edit();

		if (change && change.ending === undefined) return "save";

		return isRunning() ? "queue" : "send";
	};

	const cancelEdit = () => void edit()?.cancel().then(focus);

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
		const pasted = files.filter(({ type }) => type.startsWith("image/"));

		if (uris.some(isImageFile) || (uris.length > 0 && !isText)) {
			images().addFiles(uris);

			return true;
		}

		if (pasted.length === 0 || (isText && uris.length === 0)) return false;

		images().addPasted(pasted);

		return true;
	};

	const change = (text: string) => {
		const write = edit()?.write ?? properties.onDraftChange;

		write(text);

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
			<If when={showsFamily()}>
				<View>
					<FamilyCard
						parent={properties.session}
						isUnder={isBehindCard()}
						maxHeight={familyRoom()}
						onMove={(growth, transition) => properties.onMove?.(growth, transition)}
						onHeight={(points) => familyHeight.set(points)}
						onLeave={focus}
						focusRef={(focusHead) => (focusFamily = focusHead)}
					/>
				</View>
			</If>
			<If when={properties.queue}>
				{(queue) => (
					<View onLayout={({ bounds }) => queueHeight.set(bounds.size.height)}>
						<PromptQueue
							queue={queue()}
							isLoaded={properties.isLoaded === true}
							problem={properties.queueProblem}
							onCloseProblem={() => properties.onCloseQueueProblem?.()}
							isRunning={isRunning()}
							isBehind={isBehindCard()}
							isUnder={showsFamily()}
							maxHeight={queueRoom()}
							disabled={properties.sendDisabled === true}
							read={readQueued}
							isAway={() => properties.sendDisabled === true}
							onMove={(growth, transition) => properties.onMove?.(growth, transition)}
							onLeave={focus}
							focusRef={(focusRow) => (focusQueue = focusRow)}
						/>
					</View>
				)}
			</If>
			<View onLayout={({ bounds }) => height.set(bounds.size.height)}>
				<Field
					value={draft()}
					label={t(edit() ? "queue.edit.title" : "composer.prompt.label")}
					describedBy={properties.describedBy}
					start={
						<>
							<If when={edit()}>{(change) => <EditNotice edit={change()} onCancel={cancelEdit} />}</If>
							<If when={hasImages()}>
								<DraftImages
									images={images()}
									model={properties.choices.model?.model?.name}
									read={readQueued}
									isAway={() => properties.sendDisabled === true}
									onOpen={properties.onOpenImages}
									onLeave={focus}
								/>
							</If>
						</>
					}
					placeholder={t(isRunning() ? "composer.prompt.next" : "composer.prompt.placeholder")}
					end={
						<View class={classes().buttons()}>
							{/* It keeps its place, so that no other button comes under the pointer, and no text wraps, as a turn ends. */}
							<If when={isRunning() ? properties.stopAll : undefined}>
								{(all) => (
									<StopAllButton
										class={classes().stopAll()}
										count={all().count}
										onPress={() => {
											focus();
											all().run();
										}}
									/>
								)}
							</If>
							<If when={properties.started}>
								<View class={classes().stop()}>
									<If when={isRunning()}>
										<StopButton onPress={stop} />
									</If>
								</View>
							</If>
							<IconButton
								icon={imagePlusIcon}
								label={t("images.add")}
								disabled={!takesImages()}
								// Under the button it would cover the row of the composer.
								tooltipPlacement="top"
								onPress={() => {
									images().pick();
									focus();
								}}
							/>
							<SendButton action={action()} sending={isBusy()} disabled={cannotSend()} onPress={submit} />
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
					onEscape={edit() ? cancelEdit : properties.onEscape}
					onUp={upFromField()}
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
				<If when={isRunning() ? properties.stopAll : undefined}>
					{(all) => (
						<StopAllButton
							class={classes().stopAllBelow()}
							count={all().count}
							onPress={() => {
								focus();
								all().run();
							}}
						/>
					)}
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
