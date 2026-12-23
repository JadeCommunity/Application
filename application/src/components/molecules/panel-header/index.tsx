import type { JSX } from "nsh";

import { View } from "nsh";
import { TitleBar } from "nsh/base";

import { panelHeaderClasses } from "./classes";
import { PANEL_BORDER, PANEL_HEADER_HEIGHT } from "./measures";

type PanelHeaderProperties = {
	/** Whether the panel is at the top of the window, so that its header moves it and steps aside of its buttons. */
	movesWindow?: boolean;

	/** What the header holds, in a row. */
	children: JSX.Element;
};

/** The top row of a panel, with the line under it. It goes right inside the border of the panel. */
export function PanelHeader(properties: PanelHeaderProperties) {
	const classes = () => panelHeaderClasses();
	const Bar = properties.movesWindow ? TitleBar : View;

	// The line runs across the whole panel, because the title bar pads only its content where it overlaps the buttons.
	return (
		<View testID="panelHeader" class={classes().base()} style={{ height: PANEL_HEADER_HEIGHT - PANEL_BORDER }}>
			<Bar class={classes().bar()}>
				<View class={classes().row()} style={{ height: PANEL_HEADER_HEIGHT - 2 * PANEL_BORDER }}>
					{properties.children}
				</View>
			</Bar>
		</View>
	);
}
