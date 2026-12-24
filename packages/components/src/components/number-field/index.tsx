import type { ViewRef } from "nsh";

import { chevronDownIcon, chevronUpIcon } from "@jade/icons";
import { platform } from "nsh";
import { NumberInput } from "nsh/base";

import { Icon } from "../icon";
import { numberFieldClasses } from "./classes";

type NumberFieldProperties = {
	/** The number, or `null` while the field has none. */
	value: number | null;

	/** What the field is for, for screen readers. */
	label: string;

	/** The element whose text screen readers read after the label. */
	describedBy?: ViewRef | null;

	minimum?: number;
	maximum?: number;

	/** How far an arrow or a button goes. */
	step?: number;

	/** Marks a number that cannot be used. What stands beside the field says why. */
	invalid?: boolean;

	/** Takes the element of the field, such as to focus it. */
	ref?: (element: Pick<ViewRef, "focus">) => void;

	/** Where the field sits in its parent, as classes of layout. */
	class?: string;

	onChange: (value: number | null) => void;

	/** The person pressed Return, which leaves the focus in the field. */
	onSubmit?: () => void;

	onBlur?: () => void;
};

/** A field for a number, which the person types or steps. Once they leave it, it holds the number between its limits. */
export function NumberField(properties: NumberFieldProperties) {
	const classes = () => numberFieldClasses({ touch: !platform.desktop, invalid: properties.invalid });

	return (
		<NumberInput
			ref={properties.ref}
			value={properties.value}
			min={properties.minimum}
			max={properties.maximum}
			step={properties.step}
			controlsRight
			accessibilityLabel={properties.label}
			accessibilityDescribedBy={properties.describedBy}
			class={classes().base({ class: properties.class })}
			inputClass={classes().input()}
			controlsClass={classes().steps()}
			incrementButtonClass={classes().step()}
			decrementButtonClass={classes().step()}
			incrementButton={<Icon glyph={chevronUpIcon} size={10} class={classes().stepIcon()} />}
			decrementButton={<Icon glyph={chevronDownIcon} size={10} class={classes().stepIcon()} />}
			onChange={({ value }) => properties.onChange(value)}
			onSubmit={() => properties.onSubmit?.()}
			onBlur={() => properties.onBlur?.()}
		/>
	);
}
