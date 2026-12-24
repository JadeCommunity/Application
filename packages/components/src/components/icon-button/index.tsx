import type { Glyph } from "@jade/icons";
import type { JSX, ViewRef } from "nsh";

import { Button } from "nsh/base";

import { Icon } from "../icon";
import { Tooltip } from "../tooltip";
import { iconButtonClasses } from "./classes";

type IconButtonProperties = IconButtonContent & {
	/** What the button does, for screen readers and in its tooltip. */
	label: string;

	/** Leaves the tooltip out, for a button whose press shows the same. */
	withoutTooltip?: boolean;

	/** The keys that do the same, for its tooltip, as in `Tooltip`. */
	keys?: string;

	variant?: "ghost" | "primary";
	disabled?: boolean;

	/** Whether Tab stops at it. Without that, the keyboard needs another way to do the same. */
	focusable?: boolean;

	/** Whether the menu that it opens is open. Its tooltip would cover that. */
	expanded?: boolean;

	/** Takes the element of the button, such as to focus it. */
	ref?: (element: ViewRef) => void;

	/** Where its tooltip goes, as in `Tooltip`. */
	tooltipPlacement?: "top" | "bottom";
	tooltipAlign?: "start" | "center" | "end";

	/** Where the button sits in its parent, as classes of layout. */
	class?: string;

	/** The name that tests find the button by. */
	testID?: string;

	/** The trigger of a popover has none, because the popover hears its presses. */
	onPress?: () => void;
};

/** An icon, or something as small in its place, such as a `ProgressRing`. */
type IconButtonContent = { icon: Glyph; children?: undefined } | { icon?: undefined; children: JSX.Element };

export function IconButton(properties: IconButtonProperties) {
	const classes = () => iconButtonClasses({ variant: properties.variant });

	return (
		<Button
			ref={properties.ref}
			testID={properties.testID}
			accessibilityLabel={properties.label}
			tooltip={
				properties.withoutTooltip ? undefined : (
					<Tooltip
						label={properties.label}
						keys={properties.keys}
						placement={properties.tooltipPlacement}
						align={properties.tooltipAlign}
						disabled={properties.expanded}
					/>
				)
			}
			disabled={properties.disabled}
			focusable={properties.focusable}
			class={classes().base({ class: properties.class })}
			onPress={properties.onPress}
		>
			<If when={properties.icon} else={properties.children}>
				{(glyph) => <Icon glyph={glyph()} class={classes().icon()} />}
			</If>
		</Button>
	);
}
