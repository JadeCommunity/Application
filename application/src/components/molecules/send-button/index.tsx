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

	/** The message is on its way, and nothing else can go. */
	sending: boolean;

	/** There is nothing to send, or it cannot be sent now. */
	disabled: boolean;

	onSend: () => void;
	onStop: () => void;
};

/** Sends the message, and stops the turn while one runs. */
export function SendButton(properties: SendButtonProperties) {
	const look = () => {
		if (properties.stops) return "stop";

		if (properties.sending) return "sending";

		return properties.disabled ? "nothing" : "send";
	};

	const classes = () => sendButtonClasses({ look: look(), stops: properties.stops });
	const label = () => {
		if (properties.stops) return t("composer.stop");

		return t(properties.sending ? "composer.sending" : "composer.send");
	};

	return (
		<Button
			accessibilityLabel={label()}
			// Under the button it would cover the row of the composer.
			tooltip={<Tooltip label={label()} placement="top" />}
			busy={look() === "sending"}
			disabled={look() === "nothing" || look() === "sending"}
			class={classes().base()}
			onPress={() => (properties.stops ? properties.onStop() : properties.onSend())}
		>
			<View class={classes().arrowPlace()}>
				<Icon glyph={arrowUpIcon} class={classes().arrow()} />
			</View>
			<If when={look() === "sending"}>
				<View testID="sending" class={classes().ring()} />
			</If>
			<View class={classes().squarePlace()}>
				<View class={classes().square()} />
			</View>
			<View class={classes().focusRing()} />
		</Button>
	);
}
