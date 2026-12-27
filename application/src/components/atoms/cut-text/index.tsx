import type { JSX } from "nsh";

import { SingleLine } from "@jade/components/single-line";
import { platform, Text } from "nsh";

import { isTextLarge } from "../../text-size";

type CutTextProperties = {
	text: string;

	/** The same text in parts, when one of them has a look of its own. */
	children?: JSX.Element;

	/** The most lines that it has on a phone, and with the large text sizes there. A desktop has one. */
	lines: number;
	largeLines: number;

	/** Its look and its place in the row, as classes. */
	class?: string;

	/** Tells whether the text is cut, for the tooltip of the desktop. */
	onCutChange: (isCut: boolean) => void;
};

/**
 * A text of a list that is cut where it does not fit. A phone has no tooltip that shows all of it, so it has more lines
 * there: two titles that begin alike tell themselves apart, and large text still says enough.
 */
export function CutText(properties: CutTextProperties) {
	if (platform.desktop)
		return (
			<SingleLine text={properties.text} class={properties.class} onCutChange={properties.onCutChange}>
				{properties.children}
			</SingleLine>
		);

	return (
		<Text class={properties.class} style={{ numberOfLines: isTextLarge() ? properties.largeLines : properties.lines }}>
			{properties.children ?? properties.text}
		</Text>
	);
}
