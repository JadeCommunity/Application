import type { InputRef, JSX } from "nsh";

import { signal, View } from "nsh";
import { Input } from "nsh/base";

import { fieldClasses } from "./classes";

type FieldProperties = {
	value: string;

	/** What the field is for, for screen readers. */
	label: string;

	placeholder: string;

	/** What stands before the text, such as an icon. */
	start?: JSX.Element;

	/** What stands after the text, such as buttons, which keep their own press. */
	end?: JSX.Element;

	/** The name that tests find the field by. */
	testID?: string;

	/** The surface of the field: its layout, its fill and its corners, as classes. */
	class?: string;

	/** The size and the place of the text, as classes. */
	inputClass?: string;

	/** Grows with a text of several lines, where Return starts the next one. */
	multiline?: boolean;

	/** Takes the focus as it shows. */
	autoFocus?: boolean;

	onChange: (text: string) => void;

	/** The person pressed Return. */
	onSubmit?: () => void;
};

/**
 * A text input with what surrounds it, as one field: a press anywhere in it focuses the input, and its edge shows the
 * pointer over it and the focus of its input. Every field of the application is one of these.
 */
export function Field(properties: FieldProperties) {
	let input: InputRef | undefined;

	const focused = signal(false);
	const classes = () => fieldClasses({ focused: focused() });

	return (
		<View
			// The input is the control that the keyboard and screen readers reach, and the view around it only helps the pointer.
			accessible={false}
			focusable={false}
			testID={properties.testID}
			class={classes().base({ class: properties.class })}
			onPress={() => input?.focus()}
		>
			{properties.start}
			<Input
				ref={(element) => (input = element)}
				value={properties.value}
				multiline={properties.multiline}
				autoFocus={properties.autoFocus}
				onChange={({ value }) => properties.onChange(value)}
				onSubmit={() => properties.onSubmit?.()}
				onFocus={() => focused.set(true)}
				onBlur={() => focused.set(false)}
				placeholder={properties.placeholder}
				accessibilityLabel={properties.label}
				class={classes().input({ class: properties.inputClass })}
			/>
			{properties.end}
		</View>
	);
}
