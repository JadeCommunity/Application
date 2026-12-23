import { xIcon } from "@jade/icons";
import { Overlay, Text } from "nsh";
import { Toast as BaseToast } from "nsh/base";

import { IconButton } from "../icon-button";
import { toastClasses } from "./classes";

type ToastProperties = {
	/** The message, which screen readers read as it shows. */
	text: string;

	/** What the button that closes it does. */
	closeLabel: string;

	onClose: () => void;
};

/**
 * A message in the corner of the window. It leaves the keyboard where it is, and stays until the person closes it, so
 * that nobody misses it.
 */
export function Toast(properties: ToastProperties) {
	const classes = () => toastClasses();

	return (
		<Overlay class={classes().place()}>
			<BaseToast
				role="status"
				accessibilityLabel={properties.text}
				class={classes().base()}
				startingClass={classes().starting()}
				onDismissRequest={properties.onClose}
			>
				<Text class={classes().text()}>{properties.text}</Text>
				<IconButton icon={xIcon} label={properties.closeLabel} onPress={properties.onClose} />
			</BaseToast>
		</Overlay>
	);
}
