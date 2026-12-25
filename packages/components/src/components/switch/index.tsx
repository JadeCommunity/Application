import type { ViewRef } from "nsh";

import { platform, View } from "nsh";
import { Switch as BaseSwitch } from "nsh/base";

import { switchClasses } from "./classes";

type SwitchProperties = {
	checked: boolean;

	/** What it turns on, for screen readers. */
	label: string;

	/** The element whose text screen readers read after the label. */
	describedBy?: ViewRef | null;

	/** Takes the element of the switch, such as to focus it. */
	ref?: (element: ViewRef) => void;

	/** Where the switch sits in its parent, as classes of layout. */
	class?: string;

	onChange: (checked: boolean) => void;
};

/** Turns something on or off, at once. */
export function Switch(properties: SwitchProperties) {
	const classes = () => switchClasses({ touch: !platform.desktop });

	return (
		<BaseSwitch
			ref={properties.ref}
			checked={properties.checked}
			accessibilityLabel={properties.label}
			accessibilityDescribedBy={properties.describedBy}
			class={classes().base({ class: properties.class })}
			trackClass={classes().track()}
			thumbClass={classes().thumb()}
			onChange={({ checked }) => properties.onChange(checked)}
		>
			<View class={classes().ring()} />
		</BaseSwitch>
	);
}
