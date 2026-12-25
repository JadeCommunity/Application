import { Icon } from "@jade/components/icon";
import { Tooltip } from "@jade/components/tooltip";
import { arrowUpIcon, checkIcon } from "@jade/icons";
import { View } from "nsh";
import { Button } from "nsh/base";
import { t } from "nsh/i18n";

import { sendButtonClasses } from "./classes";

type SendButtonProperties = {
	/** What a press does: the message goes at once, it waits for the turn, or a message that waits takes its change. */
	action: "send" | "queue" | "save";

	/** The message is on its way, and nothing else can go. */
	sending: boolean;

	/** There is nothing to send, or it cannot be sent now. */
	disabled: boolean;

	onPress: () => void;
};

/** What the button does, as the key of its text. */
const LABELS = { send: "composer.send", queue: "composer.queue", save: "queue.edit.save" } as const;

/** Sends the message, also while a turn runs, which it then waits for. */
export function SendButton(properties: SendButtonProperties) {
	const look = () => {
		if (properties.sending) return "sending";

		return properties.disabled ? "nothing" : "send";
	};

	const classes = () => sendButtonClasses({ look: look(), saves: properties.action === "save" });
	const label = () => t(properties.sending ? "composer.sending" : LABELS[properties.action]);

	// Under the button it would cover the row of the composer.
	const tooltip = <Tooltip label={label()} placement="top" />;

	return (
		<Button
			testID="send"
			accessibilityLabel={label()}
			tooltip={tooltip}
			busy={look() === "sending"}
			disabled={look() !== "send"}
			class={classes().base()}
			onPress={properties.onPress}
		>
			<View class={classes().arrowPlace()}>
				<Icon glyph={arrowUpIcon} class={classes().icon()} />
			</View>
			<View class={classes().checkPlace()}>
				<Icon glyph={checkIcon} class={classes().icon()} />
			</View>
			<If when={look() === "sending"}>
				<View testID="sending" class={classes().ring()} />
			</If>
			<View class={classes().focusRing()} />
		</Button>
	);
}
