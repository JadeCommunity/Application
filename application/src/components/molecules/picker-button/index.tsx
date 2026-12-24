import type { JSX } from "nsh";

import { Icon } from "@jade/components/icon";
import { Tooltip } from "@jade/components/tooltip";
import { chevronDownIcon } from "@jade/icons";
import { Button } from "nsh/base";

import { pickerButtonClasses } from "./classes";

type PickerButtonProperties = {
	/** What it is about and what is picked, for screen readers and in its tooltip. */
	label: string;

	/** Whether its list is open. The tooltip would cover that. */
	open: boolean;

	/** The side of the button where the list and the tooltip go. */
	placement: "top" | "bottom";

	/** The edge of the button that its tooltip lines up with, which is the outer one: macOS would let it hang outside. */
	align: "start" | "end";

	/** Hides the chevron in the narrowest composer. */
	narrow?: boolean;

	/** The name that tests find the button by. */
	testID: string;

	class?: string;

	/** What is picked, as the button shows it. */
	children: JSX.Element;
};

/** The button of a list under the composer, which shows what is picked. It is neutral whatever that is (D-0142). */
export function PickerButton(properties: PickerButtonProperties) {
	const classes = () => pickerButtonClasses({ narrow: properties.narrow });

	return (
		<Button
			testID={properties.testID}
			accessibilityLabel={properties.label}
			tooltip={
				<Tooltip
					label={properties.label}
					placement={properties.placement}
					align={properties.align}
					disabled={properties.open}
				/>
			}
			class={classes().base({ class: properties.class })}
		>
			{properties.children}
			<Icon glyph={chevronDownIcon} size={12} class={classes().chevron()} />
		</Button>
	);
}
