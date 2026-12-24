import { Icon } from "@jade/components/icon";
import { chevronRightIcon } from "@jade/icons";
import { View } from "nsh";

import { openingArrowClasses } from "./classes";

type OpeningArrowProperties = {
	/** Whether what the line opens shows. The arrow then points down to it. */
	isOpen: boolean;
};

/** The arrow of a line that opens with a press. It gets stronger as the pointer or the keyboard comes to the line, a `group`. */
export function OpeningArrow(properties: OpeningArrowProperties) {
	const classes = () => openingArrowClasses({ isOpen: properties.isOpen });

	return (
		<View testID="openingArrow" class={classes().base()}>
			<Icon glyph={chevronRightIcon} size={14} class={classes().icon()} />
		</View>
	);
}
