import type { ComposerChoices } from "../../../sessions/choices";
import type { SessionRequests } from "../../../sessions/requests";
import type { ComposerArrival, Surface } from "./arrival";
import type { InputRef, LayoutAnimationAnimation, ViewRef } from "nsh";

import { Field } from "@jade/components/field";
import { Tooltip } from "@jade/components/tooltip";
import { computed, effect, platform, signal, Text, View } from "nsh";
import { t } from "nsh/i18n";

import { nameProject } from "../../../sessions/state";
import { ProjectMark } from "../../atoms/project-mark";
import { ModePicker } from "../../molecules/mode-picker";
import { ModelPicker } from "../../molecules/model-picker";
import { ProjectPicker } from "../../molecules/project-picker";
import { RequestCard } from "../../molecules/request-card";
import { SendButton } from "../../molecules/send-button";
import { pickerSide } from "../../picker-room";
import { COMPOSER_MOVE } from "./arrival";
import { AttachmentRegion, createAttachment } from "./attachment";
import { composerClasses } from "./classes";

/** What the field is made of over a transcript. Linux draws no blur, so nothing may show through there. */
const FLOATING_SURFACE = platform.select<Surface>({ ios: "glass", macos: "glass", linux: "card" }) ?? "frosted";

/** The second press of a double one comes within this time on every desktop, and must not stop what the first one sent. */
const DOUBLE_PRESS_MILLISECONDS = 500;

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

	/** Moves what is in the field with it, when it comes from the place of another composer. */
	arrival?: ComposerArrival;

	choices: ComposerChoices;

	/** What the agent asks. It is a card on the top edge of the field, and Return in the field never answers it (D-0140). */
	requests?: SessionRequests;

	/** The height of the screen, in points, which the card has to fit with the field. */
	room?: number;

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

	/** Takes the message, and the height of the field with it. The owner of the draft clears it. */
	onSend: (text: string, height: number) => void;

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

	const classes = () => composerClasses({ surface: surface(), wholeDraft: properties.wholeDraft, lines: lines() });

	const placement = () => pickerSide(properties.started);

	const isRunning = computed(() => properties.onStop !== undefined);
	const cannotSend = () =>
		properties.sendDisabled === true || properties.isSending === true || isRunning() || properties.draft.trim() === "";

	// The button stops the turn from here on. A host can take a while to start it, and a double press ends after that.
	effect(() => {
		if (isRunning() && sentAt > 0) sentAt = Date.now();
	});
	const cardRoom = () => Math.max(SMALLEST_CARD, (properties.room ?? 0) - height() - AROUND_CARD);

	const send = () => {
		// The button is disabled once the draft is empty, and would take the focus of the keyboard with it.
		focus();
		sentAt = Date.now();
		properties.onSend(properties.draft.trim(), height());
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

		if (Date.now() - sentAt > DOUBLE_PRESS_MILLISECONDS) properties.onStop?.();
	};

	const change = (text: string) => {
		properties.onDraftChange(text);

		if (!sendsComposed) return;

		sendsComposed = false;
		send();
	};

	const projectLabel = () => t("projectPicker.label", { project: nameProject(properties.choices.projectName) });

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
					placeholder={t(isRunning() ? "composer.prompt.next" : "composer.prompt.placeholder")}
					end={
						<View class={classes().send()} style={properties.arrival?.controls()}>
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
				<If
					when={properties.choices.project}
					else={
						<View
							accessible
							accessibilityLabel={projectLabel()}
							tooltip={<Tooltip label={projectLabel()} placement={placement()} align="start" />}
							class={classes().project()}
						>
							<ProjectMark project={properties.choices.projectName} />
							<Text class={classes().projectName()}>{nameProject(properties.choices.projectName)}</Text>
						</View>
					}
				>
					{(choice) => (
						<ProjectPicker
							choice={choice()}
							name={properties.choices.projectName}
							placement={placement()}
							onPick={focus}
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
