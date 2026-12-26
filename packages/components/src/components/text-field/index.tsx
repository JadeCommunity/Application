import type { InputRef, JSX, ViewRef } from "nsh";

import { fontScale, platform } from "nsh";

import { Field } from "../field";
import { STACKING_SCALE } from "../segmented-list";
import { textFieldClasses } from "./classes";

type TextFieldProperties = {
	value: string;

	/** What the field is for, for screen readers. */
	label: string;

	/** The element whose text screen readers read after the label. */
	describedBy?: ViewRef | null;

	placeholder?: string;
	autoFocus?: boolean;

	/** As in `Field`. */
	verbatim?: boolean;
	masked?: boolean;
	invalid?: boolean;

	/** What stands after the text, such as a button, which keeps its own press. */
	end?: JSX.Element;

	/** Takes the input of the field, such as to focus it. */
	ref?: (input: InputRef) => void;

	/** Puts the text of a phone's field at its end, for one that stands at the end of a row. */
	atEnd?: boolean;

	/** Where the field sits in its parent, as classes of layout. */
	class?: string;

	onChange: (text: string) => void;

	/** The person pressed Return, which leaves the focus in the field. */
	onSubmit?: () => void;

	/** The person pressed Escape. Without it, Escape takes the focus from the field. */
	onEscape?: () => void;

	onBlur?: () => void;
};

/** A field for a short text, such as the value of a setting. On a phone it has no look of its own, because its row has one. */
export function TextField(properties: TextFieldProperties) {
	const classes = () =>
		textFieldClasses({
			touch: !platform.desktop,
			atEnd: !platform.desktop && properties.atEnd && fontScale() <= STACKING_SCALE,
		});

	return (
		<Field
			ref={properties.ref}
			value={properties.value}
			label={properties.label}
			describedBy={properties.describedBy}
			placeholder={properties.placeholder}
			autoFocus={properties.autoFocus}
			verbatim={properties.verbatim}
			masked={properties.masked}
			invalid={properties.invalid}
			end={properties.end}
			edge={platform.desktop ? "ring" : "none"}
			class={classes().base({ class: properties.class })}
			inputClass={classes().input()}
			onChange={properties.onChange}
			onSubmit={properties.onSubmit}
			onEscape={properties.onEscape}
			onBlur={properties.onBlur}
		/>
	);
}
