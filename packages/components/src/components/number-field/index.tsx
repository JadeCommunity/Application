import type { ViewRef } from "nsh";

import { chevronDownIcon, chevronUpIcon } from "@jade/icons";
import { nativeComponent, platform, View } from "nsh";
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

/** The stepper of UIKit, from `jade-phone`. */
const NativeStepper = nativeComponent<
	{ look: { label: string; value: number; minimum: number; maximum: number; step: number } },
	{ change: { value: number } }
>("jade.stepper", { props: ["look"], events: ["change"] });

/** How far a stepper goes that has no limit of its own. */
const FARTHEST = 1e9;

const HAS_SYSTEM_STEPPER = platform.os === "ios";

const decimalsOf = (value: number | null) =>
	String(value ?? 0)
		.split(".")
		.at(1)?.length ?? 0;

/**
 * A field for a number, which the person types or steps. Once they leave it, it holds the number between its limits. An
 * iPhone has the stepper of its system beside it.
 */
export function NumberField(properties: NumberFieldProperties) {
	if (!HAS_SYSTEM_STEPPER) return NumberInputField(properties);

	const step = (value: number) => {
		// The system adds as computers do, where 0.7 and 0.1 are 0.7999….
		const decimals = Math.max(decimalsOf(properties.step ?? 1), decimalsOf(properties.value));

		properties.onChange(Number(value.toFixed(decimals)));
		properties.onSubmit?.();
	};

	return (
		<View class={numberFieldClasses().beside({ class: properties.class })}>
			<NumberInputField {...properties} class={undefined} />
			<View accessible={false} onPress={() => {}}>
				<NativeStepper
					look={{
						label: properties.label,
						value: properties.value ?? 0,
						minimum: properties.minimum ?? -FARTHEST,
						maximum: properties.maximum ?? FARTHEST,
						step: properties.step ?? 1,
					}}
					onChange={({ value }) => step(value)}
				/>
			</View>
		</View>
	);
}

function NumberInputField(properties: NumberFieldProperties) {
	const classes = () =>
		numberFieldClasses({ touch: !platform.desktop, invalid: properties.invalid, isPlain: HAS_SYSTEM_STEPPER });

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
