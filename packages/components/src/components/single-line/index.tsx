import type { JSX } from "nsh";

import { Text } from "nsh";

import { singleLineClasses } from "./classes";

type SingleLineProperties = {
	text: string;

	/** The same text in parts, when one of them has a look of its own. */
	children?: JSX.Element;

	/** Cuts the start, for a text whose end tells it from others, such as a path. */
	cutsStart?: boolean;

	/** The look of the text and its place in the parent, as classes. */
	class?: string;

	/** Tells after each layout whether the text is cut, so that a tooltip can show the whole. */
	onCutChange: (isCut: boolean) => void;
};

/** A text of one line, with an ellipsis where it does not fit. */
export function SingleLine(properties: SingleLineProperties) {
	const classes = () => singleLineClasses();

	return (
		<Text
			class={classes().base({ class: properties.class })}
			style={properties.cutsStart ? { textOverflow: "ellipsis-start" } : undefined}
			// NSH gives the part of the text that it draws. A test without a window always gets the whole of it.
			onTextLayout={({ lines: [line] }) => properties.onCutChange(line.text.trimEnd() !== properties.text.trimEnd())}
		>
			{properties.children ?? properties.text}
		</Text>
	);
}
