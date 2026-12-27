import type { ComposerChoices } from "../../../sessions/choices";
import type { ComposerImages } from "../../../sessions/images";
import type { SessionQueue } from "../../../sessions/queue";
import type { SessionRequests } from "../../../sessions/requests";
import type { ReadImage, ShownImage } from "../../../sessions/shown-images";
import type { ComposerComments } from "../../molecules/draft-comments";
import type { PluginOffProperties } from "../../molecules/plugin-off";
import type { ComposerArrival, Surface } from "./arrival";
import type { ComposerFiles } from "./completion";
import type { MainAction } from "./phone-bar";
import type { SlashCommand } from "jade-client";
import type { Bounds, InputRef, InputStyle, LayoutAnimationAnimation, PasteEvent, ViewRef } from "nsh";

import { Field } from "@jade/components/field";
import { IconButton } from "@jade/components/icon-button";
import { imagePlusIcon } from "@jade/icons";
import {
	cleanup,
	computed,
	effect,
	fontScale,
	keyboardFrame,
	Overlay,
	platform,
	reduceMotion,
	signal,
	untracked,
	View,
	windowSize,
} from "nsh";
import { t } from "nsh/i18n";

import { IMAGE_EXTENSIONS } from "../../../sessions/images";
import { findMentions, withoutMention } from "../../../sessions/mentions";
import { createComposerPlace } from "../../composer-place";
import { DOUBLE_PRESS_MILLISECONDS } from "../../double-press";
import { AgentPicker } from "../../molecules/agent-picker";
import { DraftComments } from "../../molecules/draft-comments";
import { DraftImages } from "../../molecules/draft-images";
import { EditNotice } from "../../molecules/edit-notice";
import { PluginOff } from "../../molecules/plugin-off";
import { ProjectButton } from "../../molecules/project-button";
import { ProjectPicker } from "../../molecules/project-picker";
import { PromptQueue } from "../../molecules/prompt-queue";
import { RequestCard } from "../../molecules/request-card";
import { SendButton } from "../../molecules/send-button";
import { StopAll } from "../../molecules/stop-all";
import { StopButton } from "../../molecules/stop-button";
import { Suggestions } from "../../molecules/suggestions";
import { KEYBOARD_MOVE } from "../../motion";
import { createPickerRoom, PICKER_MARGIN, pickerSide } from "../../picker-room";
import { growingShort } from "../../text-size";
import { COMPOSER_MOVE } from "./arrival";
import { AttachmentRegion, createAttachment } from "./attachment";
import { composerClasses } from "./classes";
import { createCompletion } from "./completion";
import { PhoneBar } from "./phone-bar";

/** What the field is made of over a transcript. Linux draws no blur, so nothing may show through there. */
const FLOATING_SURFACE = platform.select<Surface>({ ios: "glass", macos: "glass", linux: "card" }) ?? "frosted";

/** What a browser copies with a picture beside the picture itself. */
const WEB_ADDRESS = /^https?:\/\/\S+$/i;

/** Whether a file is an image by its name. Its bytes decide when it is added. */
function isImageFile(uri: string): boolean {
	return IMAGE_EXTENSIONS.includes(uri.slice(uri.lastIndexOf(".") + 1).toLowerCase());
}

/** What is between the glass of a phone and a card over it, which stands on the edge of the field elsewhere, in points. */
const CARD_SPACE = platform.desktop ? 0 : 8;

/** What stands under the field, and the last line of the transcript with the space over the card, in points. */
const AROUND_CARD = (platform.desktop ? 40 : 8) + 48;

/** The part of that for the last line of the transcript, which gives way to a card that needs it. */
const LAST_LINE = 48;

/** The composer of a phone as one line, and the least height of its buttons, in points. */
const LINE_HEIGHT = 56;
const BUTTON_HEIGHT = 44;

/** Its border, and what is between that and the buttons or the text, in points. */
const BORDER = 1;
const BUTTON_EDGE = 5;
const TEXT_EDGE = 15;

/** The space between the text and the buttons, and at both sides of a text that stands between them. */
const TEXT_SPACE = 12;
const LINE_SPACE = 4;

/** From which text size on the whole placeholder has no room between the buttons, and would be cut without a sign. */
const LARGEST_LINE_SCALE = 1.4;

/** From which width on, in points, the field has room for what an `@` does beside its buttons, in every language. */
const HINT_WIDTH = 480;

/** The height of a line of the text at the size that the system starts with. */
const TEXT_LINE = 22;

/** How long the form waits for the keyboard, in milliseconds. In a simulator it told its height after 150 to 200. */
const KEYBOARD_WAIT_MILLISECONDS = 500;

/** What stands around the text in the field, with the row of a phone's buttons, and under what is over it, in points. */
const FIELD_PADDING = platform.desktop ? 26 : TEXT_EDGE + TEXT_SPACE + BUTTON_HEIGHT + BUTTON_EDGE;
const FIELD_SPACE = 12;

/** The most lines of a draft that show under a card, with their height in points. The first one that has the room counts. */
const LINES_UNDER_CARD = [
	{ lines: "seven", height: 148 },
	{ lines: "four", height: 88 },
	{ lines: "two", height: 48 },
] as const;

/** The line that stands for a queue under a card, with the edge and the space around it, in points. */
const foldedQueue = () => (platform.desktop ? 45 : 33 + growingShort(20));

/** The rows of the queue take this part of what the field leaves of the screen, within these limits, in points. */
const QUEUE_SHARE = 0.45;
const QUEUE_HEIGHTS = { least: 76, most: platform.desktop ? 184 : 264 };

const NO_COMMENTS: ComposerComments = { comments: [] };
const NO_COMMANDS: readonly SlashCommand[] = [];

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

	/** The comments on lines of a change that go with the message. A new session has no change yet. */
	comments?: ComposerComments;

	/** The files that the text names, and the search for others. */
	files?: ComposerFiles;

	/** The commands of the agent. A session that has not started has none yet. */
	commands?: readonly SlashCommand[];

	/** The person opened one of them large. */
	onOpenImages: (images: readonly ShownImage[], index: number) => void;

	/** The composer gets higher by `growth` points, or lower, with that motion or at once. */
	onMove?: (growth: number, transition?: LayoutAnimationAnimation) => void;

	/** On a phone it becomes the card that it is with the focus, or goes back to one line. */
	onFormChange?: () => void;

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

	/** Why nobody can write here, which stands in the place of the field (T-0246). What waits in the queue still shows. */
	closed?: PluginOffProperties;

	/** Takes the message. The owner of the draft clears it. */
	onSend: (text: string) => void;

	/** Ends the turn that runs. While there is one, a message waits for its end (D-0158). */
	onStop?: () => void;

	/** How many sessions under this one can be stopped, and what ends their turns with that of this one. */
	stoppableUnder?: number;
	onStopAll?: () => void;
};

/** The place to write, with what the session runs with in a row under it. */
export function Composer(properties: ComposerProperties) {
	let input: InputRef | undefined;
	const isComposing = signal(false);
	let sendsComposed = false;
	let sentAt = 0;

	let field: ViewRef | undefined;

	const height = signal(0);
	const width = signal(0);
	const queueHeight = signal(0);

	/** Whether the input has the focus. Without it, the composer of a phone is one line. */
	const isWriting = signal(untracked(() => properties.autoFocus === true));
	const isLine = computed(() => !platform.desktop && !isWriting() && !properties.wholeDraft);

	/** The row of a phone's buttons, and those at its end, in points. */
	const buttonsHeight = signal(BUTTON_HEIGHT);
	const endWidth = signal(BUTTON_HEIGHT);

	/** Gives the caret back after a press beside the text. On a phone that would bring the keyboard, which nobody asked for. */
	const focus = () => {
		if (platform.desktop) input?.focus();
	};

	/** The prompt of the queue that the field has. What the person wrote before waits behind it. */
	const edit = computed(() => properties.queue?.edit);
	const draft = () => edit()?.text ?? properties.draft;
	const images = () => edit()?.images ?? properties.images;

	/** Those of a prompt of the queue stay as they are, because the host has them. */
	const comments = computed((): ComposerComments => {
		const change = edit();

		if (!change) return properties.comments ?? NO_COMMENTS;

		return {
			comments: change.comments.map((comment, index) => ({ ...comment, identifier: String(index) })),
		};
	});
	const hasComments = computed(() => comments().comments.length > 0);

	let focusQueue: (() => void) | undefined;

	const attachment = createAttachment({
		requests: () => properties.requests,
		space: CARD_SPACE,
		onMove: (growth, transition) => properties.onMove?.(growth, transition),
		onLeave: focus,
	});

	/** Whether something can pass behind it. On a phone it stands at the bottom of a new session too. */
	const floats = () => properties.started || (!platform.desktop && !properties.wholeDraft);

	const surface = () => {
		// That of a phone is always the glass of the system, and a card over it has an edge of its own.
		if (!platform.desktop) return floats() || FLOATING_SURFACE === "glass" ? FLOATING_SURFACE : "card";

		// Nobody decides about a request through a text that passes behind, so the field is as opaque as the card then. Glass
		// would also show what fills its corners.
		// The card of the queue goes on behind them.
		return floats() && !attachment.card() && !showsQueue() ? FLOATING_SURFACE : "card";
	};

	/** A field of a phone has no ring, and the glass of the system draws an edge of its own. */
	const edge = () => {
		if (platform.desktop) return "ring";

		return surface() === "glass" ? "none" : "still";
	};

	const hasQueue = computed(() => (properties.queue?.prompts.length ?? 0) > 0);

	/** Whether its card is there, also for reports or a problem alone. */
	const showsQueue = computed(
		() => hasQueue() || (properties.queue?.reports.length ?? 0) > 0 || properties.queueProblem !== undefined,
	);

	/** The least height with which the card shows what it asks for, in points. */
	const need = signal(0);
	const cardNeed = () => (attachment.card() ? need() : 0);

	const hasImages = computed(() => {
		const { images: waiting, isAdding, refused } = images();

		return waiting.length > 0 || isAdding || refused.length > 0;
	});

	/** Whether something stands over the text in the field, and how high that is. */
	const hasTop = computed(() => hasImages() || hasComments() || edit() !== undefined);
	const topHeight = signal(0);

	/** The project over the composer of a new session on a phone. A desktop has it under the field. */
	const phoneProject = () => (platform.desktop ? undefined : properties.choices.project);

	const lines = computed(() => {
		if (properties.wholeDraft) return "all";

		if (!attachment.card()) return hasQueue() ? "seven" : "ten";

		const top = hasTop() ? topHeight() + FIELD_SPACE : 0;
		const queue = hasQueue() ? foldedQueue() : 0;
		const free = (properties.room ?? Infinity) - AROUND_CARD + LAST_LINE - cardNeed() - queue - FIELD_PADDING - top;

		// The draft scrolls, and what the person decides about has to be in sight.
		return LINES_UNDER_CARD.find(({ height: least }) => least <= free)?.lines ?? "one";
	});

	const classes = () =>
		composerClasses({
			isPhone: !platform.desktop,
			surface: surface(),
			wholeDraft: properties.wholeDraft,
			hasTop: hasTop(),
			lines: lines(),
		});

	const placement = () => pickerSide(properties.started);

	const isRunning = computed(() => properties.onStop !== undefined);
	const canStopAll = () => isRunning() && (properties.stoppableUnder ?? 0) > 0;
	const isBusy = () => (edit() ? edit()?.isSaving === true : properties.isSending === true);

	// Its own value, because the choices that it follows are new with each piece of an answer.
	const isClosed = computed(() => properties.closed !== undefined);

	const cannotSend = computed(
		() =>
			properties.sendDisabled === true ||
			isBusy() ||
			images().isAdding ||
			edit()?.isKnown === false ||
			// A prompt that waits can keep them, because the person can pick another model until it goes.
			(edit() === undefined && images().problem !== undefined) ||
			// An image and a comment need no text beside them.
			(draft().trim() === "" && images().images.length === 0 && !hasComments()),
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

	/** What the field and the row under it leave of the screen, in points. A phone with its keyboard can have no room left. */
	const freeRoom = () => Math.max(0, (properties.room ?? 0) - height() - AROUND_CARD);
	const cardRoom = () => {
		const room = Math.max(0, freeRoom() - queueHeight());

		return Math.max(room, Math.min(room + LAST_LINE, cardNeed()));
	};

	const isBehindCard = () => attachment.isOpen() && attachment.card() !== undefined;
	const queueRoom = () => {
		const { least, most } = QUEUE_HEIGHTS;
		const share = Math.min(most, QUEUE_SHARE * freeRoom());

		if (!isBehindCard()) return Math.max(least, share);

		// Without room for a row beside the card, the rows stay folded.
		const room = Math.min(share, freeRoom() + LAST_LINE - cardNeed() - foldedQueue());

		return room < least ? 0 : room;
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

	const action = (): MainAction => {
		const change = edit();

		if (change && change.ending === undefined) return "save";

		return isRunning() ? "queue" : "send";
	};

	const cancelEdit = () => void edit()?.cancel().then(focus);

	const hasKeyboard = signal(false);
	const suggestionRoom = createPickerRoom();
	const place = createComposerPlace();
	const left = signal(0);

	/** Those of a prompt of the queue while the person changes that. */
	const files = computed((): ComposerFiles | undefined => {
		const change = edit();

		return change && properties.files
			? { ...properties.files, mentions: change.mentions, writeMentions: change.writeMentions }
			: properties.files;
	});

	const mentions = () => files()?.mentions ?? [];
	const marks = computed(() => findMentions(draft(), mentions()));

	/** Puts a text in the place of another as a person types it, so that the system can undo it. */
	const replace = (start: number, end: number, text: string) => {
		input?.setSelection(start, end);
		input?.insertText(text);
	};

	const completion = createCompletion({
		text: draft,
		files,
		commands: () => properties.commands ?? NO_COMMANDS,
		isWriting: () => hasKeyboard() && !isComposing(),
		replace,
	});

	// On a tablet the list of the sessions is beside it.
	effect(() => {
		if (completion.isOpen()) void field?.measure().then((frame) => left.set(frame?.pagePosition.x ?? 0));
	});

	const submit = () => {
		if (cannotSend()) return;

		// The draft lacks the word that an input method still composes, so the message waits until the word is in it.
		if (isComposing()) {
			sendsComposed = true;
			input?.commitComposition();

			return;
		}

		send();
	};

	const stop = (end: (() => void) | undefined) => {
		focus();

		// The second press of a double one must not stop what the first one sent.
		if (Date.now() - sentAt > DOUBLE_PRESS_MILLISECONDS) end?.();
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
		const before = draft();
		const taken = isComposing() ? undefined : withoutMention(before, text, mentions());

		// The rest of the name goes in one more step of the system, which brings this function here again.
		if (taken) return replace(taken.caret, taken.caret + text.length - taken.text.length, "");

		const write = edit()?.write ?? properties.onDraftChange;

		write(text);

		if (!sendsComposed) return;

		sendsComposed = false;
		send();
	};

	/** Whether the input has the focus, which the form follows once the keyboard moves. */
	let hasFocus = isWriting();
	let waiting: ReturnType<typeof setTimeout> | undefined;
	cleanup(() => clearTimeout(waiting));

	/** Grows from the line into the card, or goes back, in one motion with the keyboard. */
	const changeForm = () => {
		clearTimeout(waiting);

		if (platform.desktop || isWriting() === hasFocus) return;

		if (!reduceMotion()) field?.animateLayout(KEYBOARD_MOVE);

		isWriting.set(hasFocus);
		properties.onFormChange?.();
	};

	/**
	 * The input took the focus, or it left it. NSH hears of that before it hears of the keyboard, and a change between both
	 * would send the transcript back to the end that it had. One of hardware moves no keyboard, so the wait has an end.
	 */
	const changeFocus = (next: boolean) => {
		hasFocus = next;
		clearTimeout(waiting);

		if (keyboardFrame().height > 0 === next) return changeForm();

		waiting = setTimeout(changeForm, KEYBOARD_WAIT_MILLISECONDS);
	};

	effect(() => {
		const shows = keyboardFrame().height > 0;

		if (shows === hasFocus) queueMicrotask(changeForm);
	});

	// The field goes with its focus, and the next one is one line again on a phone.
	effect(() => {
		if (!isClosed()) return;

		hasFocus = false;
		queueMicrotask(changeForm);
	});

	/** The height of a line of the text at the size of the person, and that of a composer of one line. */
	const textLine = () => Math.ceil(TEXT_LINE * fontScale());
	const lineHeight = () => LINE_HEIGHT - TEXT_LINE + textLine();

	/** The place of the text: over the buttons of a phone, or between them. */
	const inputStyle = (): InputStyle | undefined => {
		if (platform.desktop) return undefined;

		if (!isLine())
			return {
				marginTop: TEXT_EDGE,
				marginBottom: TEXT_SPACE + buttonsHeight() + BUTTON_EDGE,
				marginHorizontal: TEXT_EDGE,
			};

		return {
			marginVertical: (LINE_HEIGHT - TEXT_LINE) / 2 - BORDER,
			marginLeft: BUTTON_EDGE + BUTTON_HEIGHT + LINE_SPACE,
			marginRight: BUTTON_EDGE + endWidth() + LINE_SPACE,
			maxHeight: textLine(),
			// A text of its own shows the first line, with an ellipsis. Without any opacity, screen readers would not find this.
			opacity: draft() === "" ? 1 : 0.02,
		};
	};

	const placeholder = () => {
		if (!platform.desktop && isLine() && fontScale() > LARGEST_LINE_SCALE) return t("composer.prompt.short");

		if (!platform.desktop && isLine() && isRunning()) return t("composer.prompt.nextLine");

		// In a narrow field the hint would take a second line. A phone has the whole width once the text has the focus.
		const hasCommands = (properties.commands?.length ?? 0) > 0;

		if (platform.desktop && hasCommands && files()?.search && width() >= HINT_WIDTH)
			return t(isRunning() ? "composer.prompt.nextWithCommands" : "composer.prompt.placeholderWithCommands");

		if (files()?.search && (platform.desktop ? width() >= HINT_WIDTH : fontScale() <= LARGEST_LINE_SCALE))
			return t(isRunning() ? "composer.prompt.nextWithFiles" : "composer.prompt.placeholderWithFiles");

		return t(isRunning() ? "composer.prompt.next" : "composer.prompt.placeholder");
	};

	/** The buttons of a phone's composer. */
	const drawPhoneBar = () => (
		<PhoneBar
			isLine={isLine()}
			lineHeight={lineHeight() - 2 * (BUTTON_EDGE + BORDER)}
			firstLine={draft().trim().split("\n", 1).at(0)}
			onHeight={(points) => buttonsHeight.set(Math.max(BUTTON_HEIGHT, points))}
			onEnd={(points) => endWidth.set(points)}
			choices={properties.choices}
			images={images()}
			action={action()}
			isSending={isBusy()}
			cannotSend={cannotSend()}
			onSend={submit}
			hasDraft={draft().trim() !== "" || images().images.length > 0 || hasComments() || edit() !== undefined}
			onStop={isRunning() ? () => stop(properties.onStop) : undefined}
			stoppableUnder={canStopAll() ? (properties.stoppableUnder ?? 0) : 0}
			onStopAll={() => stop(properties.onStopAll)}
		/>
	);

	/**
	 * Where the field is for the list over it. The one of a phone moves with the keyboard outside of the layout of NSH, which
	 * has it at the lower edge still.
	 */
	const suggestionAnchor = (): ViewRef | Bounds | undefined => {
		if (platform.desktop || properties.wholeDraft) return field;

		const bottom = windowSize().height - place.under() - place.covered();

		return { origin: { x: left(), y: bottom - height() }, size: { width: width(), height: height() } };
	};

	/** The list with what the word at the caret can become. It covers what stands over the field. */
	const drawSuggestions = () => (
		<Overlay
			anchor={suggestionAnchor()}
			placement="top"
			align="start"
			offset={6}
			margin={PICKER_MARGIN}
			style={{ width: width() }}
			onPressOutside={completion.close}
			onPosition={suggestionRoom.place}
		>
			<Suggestions
				label={completion.label()}
				items={completion.items()}
				marked={completion.marked()}
				status={completion.status()}
				room={suggestionRoom.room() ?? Infinity}
				onMark={completion.mark}
				onTake={(identifier) => {
					completion.take(identifier);
					input?.focus();
				}}
			/>
		</Overlay>
	);

	/** What stands beside the text on a desktop. */
	const drawButtons = () => (
		<View class={classes().buttons()}>
			{/* It keeps its place, so that no other button comes under the pointer, and no text wraps, as a turn ends. */}
			<If when={properties.started}>
				<If when={canStopAll()}>
					<StopAll
						count={properties.stoppableUnder ?? 0}
						class={classes().stopAll()}
						onPress={() => stop(properties.onStopAll)}
					/>
				</If>
				<View class={classes().stop()}>
					<If when={isRunning()}>
						<StopButton onPress={() => stop(properties.onStop)} />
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
	);

	/** What the session runs with, in the row under the field of a desktop. */
	const drawFoot = () => (
		<View
			testID="composerFoot"
			sharedElement={`${properties.session}-foot`}
			sharedTransition={COMPOSER_MOVE}
			class={classes().foot()}
		>
			<If when={canStopAll()}>
				<StopAll
					count={properties.stoppableUnder ?? 0}
					class={classes().stopAllBelow()}
					onPress={() => stop(properties.onStopAll)}
				/>
			</If>
			<If when={properties.choices.project}>
				{(choice) => <ProjectPicker choice={choice()} placement={placement()} onPick={focus} />}
			</If>
			<View class={classes().choices()}>
				<If when={properties.choices.model ?? properties.choices.mode}>
					<AgentPicker model={properties.choices.model} mode={properties.choices.mode} placement={placement()} />
				</If>
			</View>
		</View>
	);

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
								onNeed={(points) => {
									// The card before stays a moment behind this one.
									if (card().request?.identifier === attachment.card()?.request?.identifier) need.set(points);
								}}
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
							maxHeight={queueRoom()}
							disabled={properties.sendDisabled === true || isClosed()}
							isPluginOff={isClosed()}
							read={properties.readImage}
							onMove={(growth, transition) => properties.onMove?.(growth, transition)}
							onLeave={focus}
							focusRef={(focusRow) => (focusQueue = focusRow)}
						/>
					</View>
				)}
			</If>
			<If when={isClosed() ? undefined : phoneProject()}>
				{(choice) => <ProjectButton choice={choice()} class={classes().project()} />}
			</If>
			<View
				onLayout={({ bounds }) => {
					height.set(bounds.size.height);
					width.set(bounds.size.width);
				}}
			>
				<If when={completion.isOpen()}>{drawSuggestions()}</If>
				<If when={properties.closed}>{(closed) => <PluginOff {...closed()} />}</If>
				<If when={!isClosed()}>
					<Field
						value={draft()}
						label={t(edit() ? "queue.edit.title" : "composer.prompt.label")}
						describedBy={properties.describedBy}
						start={
							<If when={hasTop()}>
								<View class={classes().top()} onLayout={({ bounds }) => topHeight.set(bounds.size.height)}>
									<If when={edit()}>{(change) => <EditNotice edit={change()} onCancel={cancelEdit} />}</If>
									<If when={hasComments()}>
										<DraftComments {...comments()} onLeave={focus} />
									</If>
									<If when={hasImages()}>
										<DraftImages
											images={images()}
											model={properties.choices.model?.model?.name}
											read={properties.readImage}
											isAway={() => properties.sendDisabled === true}
											onOpen={properties.onOpenImages}
											onLeave={focus}
										/>
									</If>
								</View>
							</If>
						}
						placeholder={placeholder()}
						end={platform.desktop ? drawButtons() : drawPhoneBar()}
						testID="composer"
						sharedElement={properties.session}
						sharedTransition={COMPOSER_MOVE}
						class={classes().field()}
						style={properties.arrival?.fill(surface())}
						inputClass={classes().prompt()}
						inputStyle={inputStyle()}
						edge={edge()}
						autoFocus={properties.autoFocus}
						fieldRef={(element) => (field = element)}
						onFocus={() => {
							hasKeyboard.set(true);
							changeFocus(true);
						}}
						onBlur={() => {
							hasKeyboard.set(false);
							changeFocus(false);
						}}
						ref={(element) => {
							input = element;
							properties.inputRef?.(element);
						}}
						multiline
						// The keyboard of a phone has no Shift+Return to start one with.
						returnStartsLine={properties.wholeDraft === true || !platform.desktop}
						onChange={change}
						onPaste={paste}
						marks={marks()}
						onSelect={({ start, end }) => completion.moveCaret(start === end ? end : undefined)}
						onComposingChange={(composes) => isComposing.set(composes)}
						onEscape={completion.isOpen() ? completion.close : edit() ? cancelEdit : properties.onEscape}
						onUp={hasQueue() && !edit() ? () => focusQueue?.() : undefined}
						onSubmit={() => {
							if (!completion.submit()) submit();
						}}
					/>
				</If>
			</View>
			<If when={platform.desktop && !isClosed()}>{drawFoot()}</If>
		</View>
	);
}
