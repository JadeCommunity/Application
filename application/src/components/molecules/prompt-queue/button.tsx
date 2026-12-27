import type { Glyph } from "@jade/icons";
import type { ViewRef } from "nsh";

import { Icon } from "@jade/components/icon";
import { Tooltip } from "@jade/components/tooltip";
import { keymap, platform, Text } from "nsh";
import { Button } from "nsh/base";

import { buttonBesideLine, isTextLarge, MOST_SCALE } from "../../text-size";
import { queueButtonClasses } from "./classes";

const ICON_SIZE = platform.desktop ? 14 : 18;

type QueueButtonProperties = {
	icon: Glyph;

	/** What the button shows beside its icon. */
	word?: string;

	/** What it is called. A `word` is a part of it, because people also say what they see. */
	label: string;

	/** What its tooltip says, when that is more than its label. */
	hint?: string;

	/** The keys that do the same. */
	keys?: string;

	focusable?: boolean;
	onReference?: (element: ViewRef) => void;
	onPress: () => void;
};

/** A button at the end of a row of the queue. */
export function QueueButton(properties: QueueButtonProperties) {
	const classes = () => queueButtonClasses({ hasLabel: properties.word !== undefined });

	// The button of a row can be at the edge of the window.
	const tooltip = (
		<Tooltip
			label={properties.hint ?? properties.label}
			keys={properties.keys === undefined ? undefined : keymap.label(properties.keys)}
			placement="top"
			align="end"
		/>
	);

	return (
		<Button
			ref={(element) => properties.onReference?.(element)}
			focusable={properties.focusable}
			accessibilityLabel={properties.label}
			tooltip={tooltip}
			class={classes().base()}
			style={buttonBesideLine(20)}
			onPress={() => properties.onPress()}
		>
			<Icon glyph={properties.icon} size={ICON_SIZE} class={classes().icon()} />
			<If when={properties.word}>
				{(word) => (
					<Text maxFontSizeMultiplier={MOST_SCALE} class={classes().label()}>
						{word()}
					</Text>
				)}
			</If>
		</Button>
	);
}

type QueueToggleProperties = {
	icon: Glyph;
	label: string;
	isOpen: boolean;

	/** How many messages stand behind the next one, while they do. */
	count?: string;

	isHidden: boolean;
	onPress: () => void;
};

/** The button that shows the messages behind the next one, and hides them again from the same place. */
export function QueueToggle(properties: QueueToggleProperties) {
	const classes = () => queueButtonClasses({ isToggle: true, isHidden: properties.isHidden, isLarge: isTextLarge() });
	const tooltip = <Tooltip label={properties.label} placement="top" align="end" />;

	return (
		<Button
			testID="queueToggle"
			accessibilityLabel={properties.label}
			accessibilityState={{ expanded: properties.isOpen }}
			tooltip={tooltip}
			class={classes().base()}
			style={buttonBesideLine(20)}
			onPress={() => properties.onPress()}
		>
			<If when={properties.count}>
				{(count) => (
					<Text maxFontSizeMultiplier={MOST_SCALE} class={classes().label()}>
						{count()}
					</Text>
				)}
			</If>
			<Icon glyph={properties.icon} size={ICON_SIZE} class={classes().icon()} />
		</Button>
	);
}
