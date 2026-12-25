import type { ViewRef } from "nsh";

import { Tooltip } from "@jade/components/tooltip";
import { View } from "nsh";
import { Button } from "nsh/base";
import { t } from "nsh/i18n";

import { stopStartedClasses } from "./classes";

type StopStartedProperties = {
	/** Whether Tab stops at it. */
	focusable?: boolean;

	/** Takes its element. */
	ref?: (element: ViewRef) => void;

	/** Where it sits in its parent, as classes of layout. */
	class?: string;

	onPress: () => void;
};

/** Ends the turn of a session from its row, with the square of the button in its composer. */
export function StopStarted(properties: StopStartedProperties) {
	const classes = () => stopStartedClasses();

	return (
		<Button
			ref={properties.ref}
			testID="stopStarted"
			focusable={properties.focusable}
			accessibilityLabel={t("family.stop")}
			tooltip={<Tooltip placement="right" label={t("family.stop")} />}
			class={classes().base({ class: properties.class })}
			onPress={properties.onPress}
		>
			<View class={classes().square()} />
		</Button>
	);
}
