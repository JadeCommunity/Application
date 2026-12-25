import type { ViewRef } from "nsh";

import { Text, View } from "nsh";
import { Button as BaseButton } from "nsh/base";

import { buttonClasses } from "./classes";

type ButtonProperties = {
	/** What the button does, which starts with a verb. */
	label: string;

	variant?: "secondary" | "primary";
	disabled?: boolean;

	/** Takes the element of the button, such as to focus it. */
	ref?: (element: ViewRef) => void;

	/** Where the button sits in its parent, as classes of layout. */
	class?: string;

	onPress: () => void;
};

/** A button that says what it does in words. `IconButton` is the one for a place without room for them. */
export function Button(properties: ButtonProperties) {
	const classes = () => buttonClasses({ variant: properties.variant });

	return (
		<BaseButton
			ref={properties.ref}
			disabled={properties.disabled}
			class={classes().base({ class: properties.class })}
			onPress={properties.onPress}
		>
			<Text class={classes().label()}>{properties.label}</Text>
			<View class={classes().ring()} />
		</BaseButton>
	);
}
