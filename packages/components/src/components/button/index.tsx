import type { Glyph } from "@jade/icons";
import type { ViewRef } from "nsh";

import { platform, Text, View } from "nsh";
import { Button as BaseButton } from "nsh/base";

import { Icon } from "../icon";
import { buttonClasses } from "./classes";

type ButtonProperties = {
	/** What the button does, which starts with a verb. */
	label: string;

	/** Stands before the label, for one that alone does not say enough. */
	icon?: Glyph;

	/** What a press does, for screen readers, for a label or an icon that does not say it. */
	hint?: string;

	variant?: "secondary" | "primary";
	disabled?: boolean;

	/** Takes the element of the button, such as to focus it. */
	ref?: (element: ViewRef) => void;

	/** Where the button sits in its parent, as classes of layout. */
	class?: string;

	onPress: () => void;
};

/**
 * The text size at which a label stops on a phone. HIG asks for 200 percent, and two buttons beside each other have no room
 * for more.
 */
const MOST_SCALE = platform.desktop ? undefined : 2;

/** A button that says what it does in words. `IconButton` is the one for a place without room for them. */
export function Button(properties: ButtonProperties) {
	const classes = () =>
		buttonClasses({
			variant: properties.variant,
			hasIcon: properties.icon !== undefined,
			touch: !platform.desktop,
		});

	return (
		<BaseButton
			ref={properties.ref}
			disabled={properties.disabled}
			// NSH makes the name of the button from what is in it, also from the character of a hidden icon.
			accessibilityLabel={properties.label}
			accessibilityHint={properties.hint}
			class={classes().base({ class: properties.class })}
			onPress={properties.onPress}
		>
			<If when={properties.icon}>{(glyph) => <Icon glyph={glyph()} size={12} class={classes().icon()} />}</If>
			<Text maxFontSizeMultiplier={MOST_SCALE} class={classes().label()}>
				{properties.label}
			</Text>
			<View class={classes().ring()} />
		</BaseButton>
	);
}
