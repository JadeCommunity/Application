import type { Glyph } from "@jade/icons";

import { Text } from "nsh";

import { iconClasses } from "./classes";

type IconProperties = {
	glyph: Glyph;

	/** The size of the square that the icon fills. */
	size?: number;

	/** Its colour and its place in the parent, as classes. */
	class?: string;

	/** A colour that no class has, because it is computed. */
	color?: string;
};

export function Icon(properties: IconProperties) {
	const classes = () => iconClasses();
	const size = () => properties.size ?? 16;

	return (
		<Text
			accessibilityElementsHidden
			allowFontScaling={false}
			class={classes().base({ class: properties.class })}
			style={{ fontSize: size(), lineHeight: size(), width: size(), height: size(), color: properties.color }}
		>
			{properties.glyph}
		</Text>
	);
}
