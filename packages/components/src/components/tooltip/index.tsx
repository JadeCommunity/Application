import { Text } from "nsh";
import { Tooltip as BaseTooltip } from "nsh/base";

import { tooltipClasses } from "./classes";

type TooltipProperties = {
	/** What the trigger does. */
	label: string;

	/** Keeps it away, such as while a menu of the trigger is open. */
	disabled?: boolean;

	/** Changes to the bubble, as classes. */
	class?: string;
};

/**
 * A hint beside its trigger, which takes it as its `tooltip`. It goes below, or above where there is no room. Screen
 * readers skip it, so the trigger has to say the same as its `accessibilityLabel`.
 */
export function Tooltip(properties: TooltipProperties) {
	const classes = () => tooltipClasses();

	return (
		<BaseTooltip
			placement="bottom"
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
