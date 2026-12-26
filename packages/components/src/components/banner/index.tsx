import { xIcon } from "@jade/icons";
import { platform, Text, View } from "nsh";
import { Toast } from "nsh/base";

import { Button } from "../button";
import { IconButton } from "../icon-button";
import { bannerClasses } from "./classes";

type BannerProperties = {
	/** Marks it with an amber dot, for something that needs the attention of the person. */
	attention?: boolean;

	/** The message, which screen readers read as it shows. */
	text: string;

	/** What the person can do about it. */
	action?: { label: string; onPress: () => void };

	/** The button that closes it. Without one, it stays until what it tells of is over. */
	close?: { label: string; onPress: () => void };

	class?: string;

	/** The width of the message, which is that of the content under it, as classes. Without one it takes all the room. */
	surfaceClass?: string;
};

/**
 * A message above the content that it is put before, which moves down for it, so that it covers nothing. It leaves the
 * keyboard where it is, and does not go by itself after a time, so that nobody misses it.
 */
export function Banner(properties: BannerProperties) {
	const classes = () => bannerClasses({ touch: !platform.desktop && properties.action !== undefined });

	return (
		<View class={classes().base({ class: properties.class })}>
			<Toast
				role="status"
				accessibilityLabel={properties.text}
				class={classes().surface({ class: properties.surfaceClass })}
				startingClass={classes().starting()}
				swipeDirection={properties.close ? "right" : null}
				onDismissRequest={properties.close?.onPress}
			>
				<If when={properties.attention}>
					<View class={classes().mark()}>
						<View class={classes().dot()} />
					</View>
				</If>
				<Text class={classes().text()}>{properties.text}</Text>
				<If when={properties.action}>
					{(action) => <Button label={action().label} onPress={() => action().onPress()} />}
				</If>
				<If when={properties.close}>
					{(close) => <IconButton icon={xIcon} label={close().label} onPress={() => close().onPress()} />}
				</If>
			</Toast>
		</View>
	);
}
