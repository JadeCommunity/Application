import type { ViewRef } from "nsh";

import { Tooltip } from "@jade/components/tooltip";
import { View } from "nsh";
import { Button } from "nsh/base";
import { t } from "nsh/i18n";

import { stopStartedClasses } from "./classes";

type StopStartedProperties = {
	/** Whether Tab stops at it. */
	focusable?: boolean;

	ref?: (element: ViewRef) => void;

	/** Where it sits in its parent, as classes of layout. */
	class?: string;

	/** The keyboard came to it or left it. */
	onFocusChange?: (isFocused: boolean) => void;

	onPress: () => void;
};

/** Ends the turn of a session from its row, with the square of the button in the composer. */
export function StopStarted(properties: StopStartedProperties) {
	const classes = () => stopStartedClasses();
	const tooltip = <Tooltip placement="right" label={t("started.stop")} />;

	return (
		<Button
			ref={properties.ref}
			testID="stopStarted"
			focusable={properties.focusable}
			accessibilityLabel={t("started.stop")}
			tooltip={tooltip}
			class={classes().base({ class: properties.class })}
			onFocusIn={() => properties.onFocusChange?.(true)}
			onFocusOut={() => properties.onFocusChange?.(false)}
			onPress={properties.onPress}
		>
			<View class={classes().square()} />
		</Button>
	);
}
