import type { QueueHeight } from "./height";
import type { Glyph } from "@jade/icons";
import type { JSX } from "nsh";

import { Icon } from "@jade/components/icon";
import { cleanup, platform, Text, View } from "nsh";

import { growingShort, MOST_SCALE } from "../../text-size";
import { queueLineClasses } from "./classes";

type QueueLineProperties = {
	/** What names it among the parts of the card, and in the tests. */
	name: string;

	icon: Glyph;
	text: string;

	/** The person has to do something about it. */
	attention: boolean;

	height: QueueHeight;

	/** Puts what stands at its end under the text, which needs the whole width in large text. */
	isStacked?: boolean;

	/** What stands at its end, such as a button. */
	children?: JSX.Element;
};

/** A line of the card that says something about the whole queue. */
export function QueueLine(properties: QueueLineProperties) {
	const { name, height } = properties;
	const classes = () => queueLineClasses({ attention: properties.attention, isStacked: properties.isStacked });

	/** As high as the first line of the text, with the space around that. */
	const firstLine = () => (platform.desktop ? undefined : { height: growingShort(20) + 16 });

	cleanup(() => queueMicrotask(() => height.forget(name)));

	return (
		<View testID={name} class={classes().base()} onLayout={({ bounds }) => height.measure(name, bounds.size.height)}>
			<View class={classes().mark()} style={firstLine()}>
				<Icon glyph={properties.icon} size={14} class={classes().icon()} />
			</View>
			<Text maxFontSizeMultiplier={MOST_SCALE} class={classes().text()}>
				{properties.text}
			</Text>
			<View class={classes().end()} style={firstLine()}>
				{properties.children}
			</View>
		</View>
	);
}
