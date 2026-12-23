import type { Glyph } from "@jade/icons";
import type { ViewRef } from "nsh";

import { Button } from "nsh/base";

import { Icon } from "../icon";
import { Tooltip } from "../tooltip";
import { iconButtonClasses } from "./classes";

type IconButtonProperties = {
	icon: Glyph;

	/** What the button does, for screen readers and in its tooltip. */
	label: string;

	/** The keys that do the same, for its tooltip, as in `Tooltip`. */
	keys?: string;

	variant?: "ghost" | "primary";
	disabled?: boolean;

	/** Whether the menu that it opens is open. Its tooltip would cover that. */
	expanded?: boolean;

	/** Takes the element of the button, such as to focus it. */
	ref?: (element: ViewRef) => void;

	/** Where its tooltip goes, as in `Tooltip`. */
	tooltipPlacement?: "top" | "bottom";
	tooltipAlign?: "start" | "center" | "end";

	/** Where the button sits in its parent, as classes of layout. */
	class?: string;

	onPress: () => void;
};

export function IconButton(properties: IconButtonProperties) {
	const classes = () => iconButtonClasses({ variant: properties.variant });

	return (
		<Button
			ref={properties.ref}
			accessibilityLabel={properties.label}
			tooltip={
				<Tooltip
					label={properties.label}
					keys={properties.keys}
					placement={properties.tooltipPlacement}
					align={properties.tooltipAlign}
					disabled={properties.expanded}
				/>
			}
			disabled={properties.disabled}
			class={classes().base({ class: properties.class })}
			onPress={properties.onPress}
		>
			<Icon glyph={properties.icon} class={classes().icon()} />
		</Button>
	);
}
