import type { JSX } from "nsh";

import { ScrollRegion } from "@jade/components/scroll-region";
import { signal, Text, View } from "nsh";

import { stepDetailsClasses } from "./classes";

/** How many characters measure the width of one, which is a part of a point. */
const MEASURED = "0".repeat(500);

type WideLinesProperties = {
	label: string;

	/** The size of the text, in points. */
	fontSize: number;

	/** How wide the lines are when a character is that wide, in points. */
	width: (character: number) => number;

	children: JSX.Element;
};

/**
 * Lines at their full width, which scroll sideways. A `DiffView` scrolls them too, but tells nobody how far they go, and
 * only the pointer moves them there. The numbers of the lines go out of sight with this.
 */
export function WideLines(properties: WideLinesProperties) {
	const character = signal<number | undefined>(undefined);
	const classes = () => stepDetailsClasses();

	return (
		<>
			<View accessibilityElementsHidden class={classes().measure()}>
				<Text
					class={classes().measured()}
					style={{ fontSize: properties.fontSize }}
					onLayout={({ bounds }) => character.set(bounds.size.width / MEASURED.length)}
				>
					{MEASURED}
				</Text>
			</View>
			<If when={character()}>
				{(measured) => (
					<ScrollRegion horizontal label={properties.label}>
						<View style={{ width: properties.width(measured()) }}>{properties.children}</View>
					</ScrollRegion>
				)}
			</If>
		</>
	);
}
