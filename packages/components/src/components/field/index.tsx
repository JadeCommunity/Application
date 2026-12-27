import type { FieldMark } from "./marks";
import type { Bounds, InputRef, InputStyle, JSX, LayoutAnimationAnimation, PasteEvent, ViewRef, ViewStyle } from "nsh";

import { cleanup, computed, effect, keymap, platform, signal, View } from "nsh";
import { Input } from "nsh/base";

import { createCaretFollower } from "./caret";
import { fieldClasses } from "./classes";
import { FieldMarks } from "./marks";

type FieldProperties = {
	value: string;

	/** What the field is for, for screen readers. */
	label: string;

	/** A text elsewhere that screen readers read after the label, such as a warning about what the field holds. */
	describedBy?: ViewRef | null;

	placeholder?: string;

	/** What stands before the text, such as an icon. */
	start?: JSX.Element;

	/** What stands after the text, such as buttons, which keep their own press. */
	end?: JSX.Element;

	/** The name that tests find the field by. */
	testID?: string;

	/** As on every view of NSH: the field comes from where another one with that name was. */
	sharedElement?: string;
	sharedTransition?: LayoutAnimationAnimation;

	/** The surface of the field: its layout, its fill and its corners, as classes. */
	class?: string;

	/** What of the surface is computed as it runs, such as a motion. */
	style?: ViewStyle;

	/** The size and the place of the text, as classes. */
	inputClass?: string;

	/** What of the size and the place of the text is computed as it runs. */
	inputStyle?: InputStyle;

	/**
	 * How the edge shows: with a ring while the input has the focus, which is so without this, always the same as on a phone,
	 * or not at all, for a surface that has an edge of its own.
	 */
	edge?: "ring" | "still" | "none";

	/**
	 * Grows with a text of several lines, up to the height that `inputClass` may give, and scrolls from there. Without a
	 * height, what scrolls the field follows the caret.
	 */
	multiline?: boolean;

	/** Takes the focus as it shows. */
	autoFocus?: boolean;

	/** The parts of the text that stand out, in their order, such as the name of a file. */
	marks?: readonly FieldMark[];

	/** Leaves the text as the person types it, without corrections, for what a program reads. */
	verbatim?: boolean;

	/** Hides the text, such as a secret. */
	masked?: boolean;

	/** Marks a text that cannot be used, also for screen readers. What stands beside the field says why. */
	invalid?: boolean;

	/** Makes Return start a line in a field of several. Otherwise Return submits, and Shift+Return starts the line. */
	returnStartsLine?: boolean;

	/** Takes the input of the field, such as to focus it. */
	ref?: (input: InputRef) => void;

	/** Takes the field itself, such as to animate a change of its form. */
	fieldRef?: (field: ViewRef) => void;

	onChange: (text: string) => void;

	/**
	 * Takes what the person pastes, which can be files or an image, and says whether it took it. The text goes into the field
	 * when it did not.
	 */
	onPaste?: (paste: PasteEvent) => boolean;

	/** An input method started to compose text, which is not in the value yet, or ended. */
	onComposingChange?: (composing: boolean) => void;

	/**
	 * The person pressed Return, which leaves the focus in the field. On a desktop only a new press counts: the Return that
	 * brought the person to the field can still be held, and its repeats do nothing here.
	 */
	onSubmit?: () => void;

	/**
	 * The person pressed Escape in the input. Without it, Escape takes the focus from the input. An Escape that ends what
	 * an input method composes is not one.
	 */
	onEscape?: () => void;

	/** The caret or the selection moved, in the units of a string. */
	onSelect?: (selection: { start: number; end: number }) => void;

	/** The person pressed Down in a field of one line, such as to go on to its results. */
	onDown?: () => void;

	/** The person pressed Up in an empty field, such as to go back to what is over it. */
	onUp?: () => void;

	/** The input took the focus, or it left it. */
	onFocus?: () => void;
	onBlur?: () => void;
};

/**
 * A text input with what surrounds it, as one field: a press anywhere in it focuses the input, and its edge shows the
 * pointer over it and the focus of its input. Every field of the application is one of these.
 */
export function Field(properties: FieldProperties) {
	let input: InputRef | undefined;

	// A field that takes the focus as it shows has its ring from the start, without the fade of a ring that comes.
	const focused = signal(properties.autoFocus === true);
	const composing = signal(false);
	const place = signal<Bounds>();
	const caretPlace = signal<Bounds>();
	const caretIndex = signal(0);

	// Its own value, so that a key in a text does not bind the others again.
	const isEmpty = computed(() => properties.value === "");
	const classes = () => fieldClasses({ focused: focused(), invalid: properties.invalid, edge: properties.edge });
	const caret = properties.multiline ? createCaretFollower({ value: () => properties.value, focused }) : undefined;

	const change = (text: string) => {
		caret?.write(text);
		properties.onChange(text);
	};

	effect(() => {
		const { onEscape, onDown, onSubmit, returnStartsLine } = properties;
		const onUp = isEmpty() ? properties.onUp : undefined;

		// While an input method composes, Return and Escape end that and Down goes through what it offers.
		if (!focused() || composing()) return;

		if (onEscape) cleanup(keymap.bind("escape", onEscape, { when: "always" }));

		if (onDown) cleanup(keymap.bind("down", onDown, { when: "always" }));

		if (onUp) cleanup(keymap.bind("up", onUp, { when: "always" }));

		// NSH takes every repeat of a key that is bound, and calls the binding only for a new press.
		if (onSubmit && !returnStartsLine) cleanup(keymap.bind("enter", onSubmit, { when: "always" }));
	});

	return (
		<View
			// The input is the control that the keyboard and screen readers reach, and the view around it only helps the pointer.
			ref={properties.fieldRef}
			accessible={false}
			focusable={false}
			testID={properties.testID}
			sharedElement={properties.sharedElement}
			sharedTransition={properties.sharedTransition}
			class={classes().base({ class: properties.class })}
			style={properties.style}
			onPress={() => input?.focus()}
		>
			{caret && <View ref={caret.setMark} class={classes().caret()} style={caret.markStyle()} />}
			{properties.start}
			<If when={(properties.marks?.length ?? 0) > 0 ? place() : undefined}>
				{(bounds) => (
					<FieldMarks
						value={properties.value}
						marks={properties.marks ?? []}
						place={bounds()}
						caret={{ index: caretIndex(), bounds: caretPlace() }}
						focused={focused()}
						inputClass={properties.inputClass}
					/>
				)}
			</If>
			<Input
				ref={(element) => {
					input = element;
					properties.ref?.(element);
				}}
				value={properties.value}
				multiline={properties.multiline}
				masked={properties.masked}
				autoCorrect={!properties.verbatim}
				autoCapitalize={properties.verbatim ? "none" : "sentences"}
				autoFocus={properties.autoFocus}
				submitBehavior={properties.returnStartsLine ? "newline" : "submit"}
				// A file that was copied in the Finder comes with its name as a text.
				pasteBehavior={properties.onPaste ? "report" : "insert"}
				// Without a listener the system does not read the files of the clipboard.
				onPaste={
					properties.onPaste &&
					((paste) => {
						if (properties.onPaste?.(paste) === false) input?.insertText(paste.text);
					})
				}
				onChange={({ value }) => change(value)}
				onCompositionChange={(composition) => {
					composing.set(composition.composing);
					properties.onComposingChange?.(composition.composing);
				}}
				onSubmit={() => {
					// The input of a desktop also reports the repeats that come before the key is bound. A keyboard on the screen
					// has no key to bind and none to hold.
					if (!platform.desktop) properties.onSubmit?.();
				}}
				onSelectionChange={(selection) => {
					caret?.select(selection);
					caretIndex.set(selection.end);
					properties.onSelect?.(selection);
				}}
				onCaretMove={({ bounds }) => {
					caretPlace.set(bounds);
					caret?.move(bounds);
				}}
				onLayout={({ bounds }) => {
					place.set(bounds);
					caret?.setInput(bounds);
				}}
				onFocus={() => {
					focused.set(true);
					properties.onFocus?.();
				}}
				onBlur={() => {
					focused.set(false);
					properties.onBlur?.();
				}}
				placeholder={properties.placeholder}
				accessibilityLabel={properties.label}
				accessibilityDescribedBy={properties.describedBy}
				accessibilityState={{ invalid: properties.invalid }}
				class={classes().input({ class: properties.inputClass })}
				style={properties.inputStyle}
			/>
			{properties.end}
		</View>
	);
}
