import type { Glyph } from "@jade/icons";

import { Text } from "nsh";

import { classes } from "./classes";

type IconProperties = {
	glyph: Glyph;

	/** The size of the square that the icon fills. */
	size?: number;

	/** The colour, as a class of text. */
	class?: string;
};

export function Icon(properties: IconProperties) {
	const size = () => properties.size ?? 16;

	return (
		<Text
			accessibilityElementsHidden
			allowFontScaling={false}
			class={classes({ class: properties.class })}
			style={{ fontSize: size(), lineHeight: size(), width: size(), height: size() }}
		>
			{properties.glyph}
		</Text>
	);
}
