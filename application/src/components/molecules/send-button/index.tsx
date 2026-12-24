import { Icon } from "@jade/components/icon";
import { Tooltip } from "@jade/components/tooltip";
import { arrowUpIcon } from "@jade/icons";
import { View } from "nsh";
import { Button } from "nsh/base";
import { t } from "nsh/i18n";

import { sendButtonClasses } from "./classes";

type SendButtonProperties = {
	/** A turn runs, so the button ends it. The message waits until then (D-0086). */
	stops: boolean;

	/** There is nothing to send, or it cannot be sent now. */
	disabled: boolean;

	onSend: () => void;
	onStop: () => void;
};

/** Sends the message, and stops the turn while one runs. */
export function SendButton(properties: SendButtonProperties) {
	const look = () => {
		if (properties.stops) return "stop";

		return properties.disabled ? "nothing" : "send";
	};

	const classes = () => sendButtonClasses({ look: look(), stops: properties.stops });
	const label = () => t(properties.stops ? "composer.stop" : "composer.send");

	return (
		<Button
			accessibilityLabel={label()}
			// Under the button it would cover the row of the composer.
			tooltip={<Tooltip label={label()} placement="top" />}
			disabled={look() === "nothing"}
			class={classes().base()}
			onPress={() => (properties.stops ? properties.onStop() : properties.onSend())}
		>
			<View class={classes().arrowPlace()}>
				<Icon glyph={arrowUpIcon} class={classes().arrow()} />
			</View>
			<View class={classes().squarePlace()}>
				<View class={classes().square()} />
			</View>
		</Button>
	);
}
