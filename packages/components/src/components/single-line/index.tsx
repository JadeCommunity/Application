import { Text } from "nsh";

import { singleLineClasses } from "./classes";

type SingleLineProperties = {
	text: string;

	/** The look of the text and its place in the parent, as classes. */
	class?: string;

	/** Tells after each layout whether the end of the text is cut, so that a tooltip can show the whole. */
	onCutChange: (isCut: boolean) => void;
};

/** A text of one line, with an ellipsis where it does not fit. */
export function SingleLine(properties: SingleLineProperties) {
	const classes = () => singleLineClasses();

	return (
		<Text
			class={classes().base({ class: properties.class })}
			// NSH gives the part of the text that it draws. A test without a window always gets the whole of it.
			onTextLayout={({ lines: [line] }) => properties.onCutChange(line.text.trimEnd() !== properties.text.trimEnd())}
		>
			{properties.text}
		</Text>
	);
}
