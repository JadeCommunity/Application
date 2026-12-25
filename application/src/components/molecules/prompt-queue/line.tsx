import type { QueueHeight } from "./height";
import type { Glyph } from "@jade/icons";
import type { JSX } from "nsh";

import { Icon } from "@jade/components/icon";
import { cleanup, Text, View } from "nsh";

import { queueLineClasses } from "./classes";

type QueueLineProperties = {
	/** What names it among the parts of the card, and in the tests. */
	name: string;

	icon: Glyph;
	text: string;

	/** The person has to do something about it. */
	attention: boolean;

	/** Whether nothing is over it in the card. */
	isFirst: boolean;

	height: QueueHeight;

	/** What stands at its end, such as a button. */
	children?: JSX.Element;
};

/** A line over the rows of a queue, which says something about all of them. */
export function QueueLine(properties: QueueLineProperties) {
	const { name, height } = properties;
	const classes = () => queueLineClasses({ attention: properties.attention, isFirst: properties.isFirst });

	cleanup(() => queueMicrotask(() => height.forget(name)));

	return (
		<View testID={name} class={classes().base()} onLayout={({ bounds }) => height.measure(name, bounds.size.height)}>
			<Icon glyph={properties.icon} size={14} class={classes().icon()} />
			<Text class={classes().text()}>{properties.text}</Text>
			{properties.children}
		</View>
	);
}
