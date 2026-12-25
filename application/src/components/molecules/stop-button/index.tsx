import { Tooltip } from "@jade/components/tooltip";
import { createMotion, View } from "nsh";
import { Button } from "nsh/base";
import { t } from "nsh/i18n";

import { stopButtonClasses } from "./classes";

// better-motion: a small element comes in 150 ms.
const ENTRANCE_MILLISECONDS = 150;

type StopButtonProperties = {
	onPress: () => void;
};

/** Ends the turn that runs. */
export function StopButton(properties: StopButtonProperties) {
	const classes = () => stopButtonClasses();
	const entrance = createMotion({ enter: "fadeIn", duration: ENTRANCE_MILLISECONDS });

	return (
		<View style={entrance.style}>
			<Button
				accessibilityLabel={t("composer.stop")}
				// Under the button it would cover the row of the composer.
				tooltip={<Tooltip label={t("composer.stop")} placement="top" />}
				class={classes().base()}
				onPress={properties.onPress}
			>
				<View class={classes().square()} />
			</Button>
		</View>
	);
}
