import type { Glyph } from "@jade/icons";

import { View } from "nsh";

import { Icon } from "../icon";
import { iconButtonClasses } from "./classes";

type IconButtonProperties = {
	icon: Glyph;
	label: string;
	variant?: "ghost" | "primary";
	disabled?: boolean;

	/** Where the button sits in its parent, as classes of layout. */
	class?: string;

	onPress: () => void;
};

export function IconButton(properties: IconButtonProperties) {
	const classes = () => iconButtonClasses({ variant: properties.variant });

	return (
		<View
			role="button"
			accessibilityLabel={properties.label}
			disabled={properties.disabled}
			class={classes().base({ class: properties.class })}
			onPress={properties.onPress}
		>
			<Icon glyph={properties.icon} class={classes().icon()} />
		</View>
	);
}
