import type { JSX } from "nsh";

import { LayoutAnimation, reduceMotion, signal, View } from "nsh";
import { ResizablePanel, ResizablePanelGroup } from "nsh/base";

import { shellClasses } from "./classes";
import {
	REDUCED_FADE_MILLISECONDS,
	SIDEBAR_CLOSING_SECONDS,
	SIDEBAR_OPENING_SECONDS,
	sidebarFadeMilliseconds,
	spring,
} from "./motion";

/** What the shell tells the content of its sidebar and of its panel about the sidebar. */
export type ShellSidebar = {
	/** The sidebar takes no room, so the panel shows the button that brings it back. */
	hidden: () => boolean;

	/** How long what comes or goes with the sidebar fades, in milliseconds. */
	fadeMilliseconds: () => number;

	show: () => void;
	hide: () => void;
};

type ShellProperties = {
	/** The content of the sidebar. */
	sidebar: (sidebar: ShellSidebar) => JSX.Element;

	/** The content of the panel beside the sidebar. */
	panel: (sidebar: ShellSidebar) => JSX.Element;
};

/**
 * How the sidebar stands. A sidebar that closes stays drawn while it goes: it slides away, or with less motion it fades
 * where it is. Once closed it is hidden from the pointer, the keyboard and screen readers.
 */
type SidebarState = "open" | "closing" | "closed";

// The width the sidebar first opens at and a double click on its edge returns it to, and how far the person can drag it
// (D-0091).
const SIDEBAR_WIDTH = 260;
const SIDEBAR_MINIMUM_WIDTH = 220;
const SIDEBAR_MAXIMUM_WIDTH = 400;

/** The window's layout: a sidebar the person resizes, hides and shows, and the panel beside it. */
export function Shell(properties: ShellProperties) {
	const state = signal<SidebarState>("open");
	const width = signal(SIDEBAR_WIDTH);
	let motions = 0;

	// With less motion a closing sidebar keeps its room until its fade ends, so that the fade can be seen.
	const takesRoom = () => state() === "open" || (state() === "closing" && reduceMotion());

	// The sidebar's width springs and the panel follows it. A new motion starts from where the last one left the frames,
	// so a press halfway turns the sidebar back. The person's drags move the width without any of this.
	const move = (open: boolean) => {
		motions += 1;

		const motion = motions;
		const finish = () => {
			if (motion === motions && state() === "closing") state.set("closed");
		};

		if (reduceMotion()) {
			state.set(open ? "open" : "closing");

			if (!open) setTimeout(finish, REDUCED_FADE_MILLISECONDS);

			return;
		}

		const seconds = open ? SIDEBAR_OPENING_SECONDS : SIDEBAR_CLOSING_SECONDS;

		LayoutAnimation.configureNext({ duration: seconds * 1000, update: spring(seconds) }, finish);
		state.set(open ? "open" : "closing");
	};

	const sidebar: ShellSidebar = {
		hidden: () => !takesRoom(),
		fadeMilliseconds: () => sidebarFadeMilliseconds(state() === "open"),
		show: () => move(true),
		hide: () => move(false),
	};

	const classes = () => shellClasses({ sidebar: state(), sidebarHidden: sidebar.hidden() });
	const sidebarContent = properties.sidebar(sidebar);
	const panelContent = properties.panel(sidebar);

	return (
		<ResizablePanelGroup
			class={classes().base()}
			handleClass={classes().handle()}
			handleAccessibilityLabel="Resize the sidebar"
		>
			<ResizablePanel
				testID="sidebar"
				// The size never follows a drag, because a double click returns to it. The group keeps the dragged width itself,
				// also while the limits leave a closed sidebar no room.
				size={SIDEBAR_WIDTH}
				minSize={takesRoom() ? SIDEBAR_MINIMUM_WIDTH : 0}
				maxSize={takesRoom() ? SIDEBAR_MAXIMUM_WIDTH : 0}
				fixed
				onResize={({ size }) => width.set(size)}
				accessibilityElementsHidden={state() !== "open"}
				class={classes().sidebarRegion()}
				style={{ transitionDuration: sidebar.fadeMilliseconds() }}
			>
				<View
					class={classes().sidebarContent()}
					// Unless the sidebar is open, its content keeps its width, so that nothing in it wraps as the panel closes.
					style={{ minWidth: state() === "open" ? 0 : width() }}
				>
					{sidebarContent}
				</View>
			</ResizablePanel>
			<ResizablePanel class={classes().panel()}>{panelContent}</ResizablePanel>
		</ResizablePanelGroup>
	);
}
