import { Text } from "nsh";
import { Tooltip as BaseTooltip } from "nsh/base";

import { tooltipClasses } from "./classes";

type TooltipProperties = {
	/** What the trigger does, or the whole of a text that is cut in it. */
	label: string;

	/** The keys that do the same, as this system writes them. They follow the label in a weaker color. */
	keys?: string;

	/** Keeps it away, such as while a menu of the trigger is open or nothing is cut. */
	disabled?: boolean;

	/** Whether it shows, for a trigger that decides it. Without it, it follows the pointer and the focus by itself. */
	open?: boolean;

	/** The pointer or the focus came to rest on the trigger, or left it. */
	onOpenChange?: (open: boolean) => void;

	/**
	 * The side of the trigger it goes on, and which of its edges lines up with that of the trigger. A trigger at an edge of
	 * the window says where the room is: macOS draws the hint in a window of its own and would let it hang outside.
	 */
	placement?: "top" | "bottom" | "right";
	align?: "start" | "center" | "end";

	/** The gap to the trigger, in points, for a trigger with something around it that the hint must not cover. */
	offset?: number;

	/** Changes to the bubble, as classes. */
	class?: string;
};

/**
 * A hint beside its trigger, which takes it as its `tooltip`. It goes below unless its trigger says otherwise. Screen readers
 * skip it, so the trigger has to say the label as its `accessibilityLabel`.
 *
 * For a `Button` whose properties can change under the pointer, such as its label, it is made before that, in a constant.
 * NSH reads all the properties of a component again when one of them changes. A tooltip that is written there is then
 * another one, and the one that shows goes. A `View` reads each property on its own.
 */
export function Tooltip(properties: TooltipProperties) {
	const classes = () => tooltipClasses();

	return (
		<BaseTooltip
			placement={properties.placement ?? "bottom"}
			align={properties.align}
			offset={properties.offset}
			disabled={properties.disabled}
			open={properties.open}
			onOpenChange={({ open }) => properties.onOpenChange?.(open)}
			accessibilityElementsHidden
			class={classes().base({ class: properties.class })}
			startingClass={classes().starting()}
			endingClass={classes().ending()}
		>
			<Text class={classes().label()}>{properties.label}</Text>
			<If when={properties.keys}>{(keys) => <Text class={classes().keys()}>{keys()}</Text>}</If>
		</BaseTooltip>
	);
}
