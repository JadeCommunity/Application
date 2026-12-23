import { xIcon } from "@jade/icons";
import { Text, View } from "nsh";
import { Toast } from "nsh/base";

import { IconButton } from "../icon-button";
import { bannerClasses } from "./classes";

type BannerProperties = {
	/** The message, which screen readers read as it shows. */
	text: string;

	/** What the button that closes it does. */
	closeLabel: string;

	onClose: () => void;

	class?: string;
};

/**
 * A message above the content that it is put before, which moves down for it, so that it covers nothing. It leaves the
 * keyboard where it is, and stays until the person closes it, so that nobody misses it.
 */
export function Banner(properties: BannerProperties) {
	const classes = () => bannerClasses();

	return (
		<View class={classes().base({ class: properties.class })}>
			<Toast
				role="status"
				accessibilityLabel={properties.text}
				class={classes().surface()}
				startingClass={classes().starting()}
				onDismissRequest={properties.onClose}
			>
				<Text class={classes().text()}>{properties.text}</Text>
				<IconButton icon={xIcon} label={properties.closeLabel} onPress={properties.onClose} />
			</Toast>
		</View>
	);
}
