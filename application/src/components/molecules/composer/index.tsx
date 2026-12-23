import type { ComposerArrival, Surface } from "./arrival";
import type { InputRef, ViewRef } from "nsh";

import { Field } from "@jade/components/field";
import { IconButton } from "@jade/components/icon-button";
import { Tooltip } from "@jade/components/tooltip";
import { arrowUpIcon } from "@jade/icons";
import { platform, Text, View } from "nsh";
import { t } from "nsh/i18n";

import { COMPOSER_MOVE } from "./arrival";
import { composerClasses } from "./classes";

/** What the composer is made of over a transcript. Linux draws no blur, so nothing may show through there. */
const FLOATING_SURFACE = platform.select<Surface>({ ios: "glass", macos: "glass", linux: "card" }) ?? "frosted";

type ComposerProperties = {
	/** The names of the model and of the effort that answer. */
	model: string;
	effort: string;

	/** What the person wrote and did not send. */
	draft: string;
	onDraftChange: (text: string) => void;

	/** Lies over a transcript that scrolls behind it, and shows it through glass or a blur where the system has them. */
	floating?: boolean;

	/**
	 * What this composer has in common with another. One that takes the place of the other in the same turn moves from
	 * there to its own, as if both were one.
	 */
	sharedElement?: string;

	/** Moves what is in the composer with it, when it comes so. */
	arrival?: ComposerArrival;

	/** Takes the focus as it shows. */
	autoFocus?: boolean;

	/** Takes the input, such as to focus it. */
	inputRef?: (input: InputRef) => void;

	/**
	 * Shows the whole draft, however long, for a text that the person did not write. Return then starts a line, and only
	 * the button sends. Without it, the composer grows up to a limit and Return sends.
	 */
	wholeDraft?: boolean;

	/** What screen readers read about the draft, such as where it came from. */
	describedBy?: ViewRef;

	/** The person pressed Escape in the input. Without it, Escape takes the focus from the input. */
	onEscape?: () => void;

	/** A message cannot be sent now. The person goes on writing, and the draft stays. */
	sendDisabled?: boolean;

	/** The owner of the draft clears it. */
	onSend: (text: string) => void;
};

export function Composer(properties: ComposerProperties) {
	let input: InputRef | undefined;
	let composing = false;
	let sendsComposed = false;

	const surface = () => (properties.floating ? FLOATING_SURFACE : "card");
	const classes = () => composerClasses({ surface: surface(), wholeDraft: properties.wholeDraft });

	const cannotSend = () => properties.sendDisabled === true || properties.draft.trim() === "";

	const send = () => {
		// The button is disabled once the draft is empty, and would take the focus of the keyboard with it.
		input?.focus();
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

	const change = (text: string) => {
		properties.onDraftChange(text);

		if (!sendsComposed) return;

		sendsComposed = false;
		send();
	};

	return (
		<Field
			value={properties.draft}
			label={t("composer.prompt.label")}
			describedBy={properties.describedBy}
			placeholder={t("composer.prompt.placeholder")}
			end={
				<View class={classes().controls()} style={properties.arrival?.controls()}>
					<Text tooltip={<Tooltip label={properties.model} />} class={classes().model()}>
						{properties.model}
					</Text>
					<Text class={classes().effort()}>{properties.effort}</Text>
					<IconButton
						icon={arrowUpIcon}
						label={t("composer.send")}
						variant="primary"
						disabled={cannotSend()}
						onPress={submit}
					/>
				</View>
			}
			testID="composer"
			sharedElement={properties.sharedElement}
			sharedTransition={COMPOSER_MOVE}
			class={classes().base()}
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
	);
}
