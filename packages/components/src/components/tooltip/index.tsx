import { Text } from "nsh";
import { Tooltip as BaseTooltip } from "nsh/base";

import { tooltipClasses } from "./classes";

type TooltipProperties = {
	/** What the trigger does, or the whole of a text that is cut in it. */
	label: string;

	/** Keeps it away, such as while a menu of the trigger is open or nothing is cut. */
	disabled?: boolean;

	/**
	 * The side of the trigger it goes on, and which of its edges lines up with that of the trigger. A trigger at an edge of
	 * the window says where the room is: macOS draws the hint in a window of its own and would let it hang outside.
	 */
	placement?: "top" | "bottom" | "right";
	align?: "start" | "center" | "end";

	/** Changes to the bubble, as classes. */
	class?: string;
};

/**
 * A hint beside its trigger, which takes it as its `tooltip`. It goes below unless its trigger says otherwise. Screen readers
 * skip it, so the trigger has to say the same as its `accessibilityLabel`.
 */
export function Tooltip(properties: TooltipProperties) {
	const classes = () => tooltipClasses();

	return (
		<BaseTooltip
			placement={properties.placement ?? "bottom"}
			align={properties.align}
			disabled={properties.disabled}
			accessibilityElementsHidden
			class={classes().base({ class: properties.class })}
			startingClass={classes().starting()}
			endingClass={classes().ending()}
		>
			<Text class={classes().label()}>{properties.label}</Text>
		</BaseTooltip>
	);
}
