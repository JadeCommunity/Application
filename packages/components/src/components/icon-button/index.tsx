import type { Glyph } from "@jade/icons";
import type { JSX, ViewRef } from "nsh";

import { platform } from "nsh";
import { Button } from "nsh/base";

import { Icon } from "../icon";
import { Tooltip } from "../tooltip";
import { iconButtonClasses } from "./classes";

type IconButtonProperties = IconButtonContent & {
	/** What the button does, for screen readers and in its tooltip, unless that has a `hint` of its own. */
	label: string;

	/** What its tooltip says, for a button whose label says more than a glance wants. */
	hint?: string;

	/** The keys that do the same, for its tooltip, as in `Tooltip`. */
	keys?: string;

	variant?: "ghost" | "primary";
	disabled?: boolean;

	/** Whether Tab stops at it. Without that, the keyboard needs another way to do the same. */
	focusable?: boolean;

	/** Whether the menu or the card that it opens is open. Its tooltip would cover that. */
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

/**
 * How far around the button a finger can press it, in points: 44 high, which Apple asks for. At its sides are often other
 * buttons, 4 points away.
 */
const TOUCH_AROUND = { top: 8, bottom: 8, left: 2, right: 2 };

/** An icon, or something as small in its place, such as a `ProgressRing`. */
type IconButtonContent = { icon: Glyph; children?: undefined } | { icon?: undefined; children: JSX.Element };

export function IconButton(properties: IconButtonProperties) {
	const classes = () => iconButtonClasses({ variant: properties.variant });

	const tooltip = (
		<Tooltip
			label={properties.hint ?? properties.label}
			keys={properties.keys}
			placement={properties.tooltipPlacement}
			align={properties.tooltipAlign}
			disabled={properties.expanded}
			class={classes().hint()}
		/>
	);

	return (
		<Button
			ref={properties.ref}
			testID={properties.testID}
			accessibilityLabel={properties.label}
			tooltip={tooltip}
			disabled={properties.disabled}
			focusable={properties.focusable}
			hitSlop={platform.desktop ? undefined : TOUCH_AROUND}
			class={classes().base({ class: properties.class })}
			onPress={properties.onPress}
		>
			<If when={properties.icon} else={properties.children}>
				{(glyph) => <Icon glyph={glyph()} class={classes().icon()} />}
			</If>
		</Button>
	);
}
