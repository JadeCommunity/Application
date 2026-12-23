import type { GestureResponderEvent, JSX } from "nsh";

import { IconButton } from "@jade/components/icon-button";
import { panelLeftIcon } from "@jade/icons";
import { batch, LayoutAnimation, reduceMotion, signal, Text, View } from "nsh";
import { ResizablePanel, ResizablePanelGroup, TitleBar } from "nsh/base";
import { t } from "nsh/i18n";

import { shellClasses } from "./classes";
import {
	REDUCED_FADE_MILLISECONDS,
	SIDEBAR_CLOSING_SECONDS,
	SIDEBAR_OPENING_SECONDS,
	sidebarFadeMilliseconds,
	spring,
} from "./motion";

type ShellProperties = {
	sidebarOpen: boolean;

	/** The person opens or closes the sidebar. The shell plays the motion here, so a change from elsewhere has none. */
	onSidebarOpenChange: (open: boolean) => void;

	/** The text of the sidebar's title bar. */
	sidebarTitle: string;

	/** The screen in the sidebar. */
	sidebar: JSX.Element;

	/** What the panel's title bar holds. */
	panelTitle: JSX.Element;

	/** The screen in the panel beside the sidebar. */
	panel: JSX.Element;
};

/**
 * How the sidebar stands. A sidebar that closes stays drawn while it goes: it slides away, or with less motion it fades
 * where it is. Once closed it is hidden from the pointer, the keyboard and screen readers.
 */
type SidebarState = "open" | "closing" | "closed";

// The width the sidebar first opens at and a double click on its edge returns it to, and how far the person can drag it
// (D-0091). A drag past half of the minimum closes it.
const SIDEBAR_WIDTH = 260;
const SIDEBAR_MINIMUM_WIDTH = 220;
const SIDEBAR_MAXIMUM_WIDTH = 400;
const SIDEBAR_CLOSING_WIDTH = SIDEBAR_MINIMUM_WIDTH / 2;

// The room of a sidebar that a drag closed, until the person lets go. The group takes the handle away from a panel of no
// width, and the drag ends with it. A tenth of a point keeps the handle, and nothing moves by it.
const SIDEBAR_HELD_WIDTH = 0.1;

// How far from the edge a press still takes it: the group's handle is a band of 9 points centered on the edge.
const EDGE_REACH = 4.5;

/**
 * The layout of a desktop window: a sidebar the person resizes, hides and shows, and the panel beside it. It draws all
 * that belongs to the window, such as the title bars, so that a screen also fits a layout where the system draws them.
 */
export function Shell(properties: ShellProperties) {
	const closing = signal(false);
	const state = (): SidebarState => {
		if (properties.sidebarOpen) return "open";

		return closing() ? "closing" : "closed";
	};

	// The width of the open sidebar, as the group last reported it.
	const width = signal(SIDEBAR_WIDTH);
	const dragsEdge = signal(false);
	let motions = 0;

	// With less motion a closing sidebar keeps its room until its fade ends, so that the fade can be seen.
	const takesRoom = () => state() === "open" || (state() === "closing" && reduceMotion());
	const minimumWidth = () => (takesRoom() ? SIDEBAR_MINIMUM_WIDTH : 0);
	const maximumWidth = () => {
		if (takesRoom()) return SIDEBAR_MAXIMUM_WIDTH;

		return dragsEdge() ? SIDEBAR_HELD_WIDTH : 0;
	};

	// Unless the sidebar is open, its content keeps its width, so that nothing in it wraps as the panel closes. A drag
	// closes it from its minimum.
	const contentWidth = () => {
		if (state() === "open") return 0;

		return dragsEdge() ? SIDEBAR_MINIMUM_WIDTH : width();
	};

	// The sidebar's width springs and the panel follows it. A new motion starts from where the last one left the frames,
	// so a press halfway turns the sidebar back. The person's drags move the width without any of this.
	const move = (open: boolean) => {
		motions += 1;

		const motion = motions;
		const finish = () => {
			if (motion === motions) closing.set(false);
		};
		const change = () => {
			batch(() => {
				closing.set(!open);
				properties.onSidebarOpenChange(open);
			});
		};

		if (reduceMotion()) {
			change();

			if (!open) setTimeout(finish, REDUCED_FADE_MILLISECONDS);

			return;
		}

		const seconds = open ? SIDEBAR_OPENING_SECONDS : SIDEBAR_CLOSING_SECONDS;

		LayoutAnimation.configureNext({ duration: seconds * 1000, update: spring(seconds) }, finish);
		change();
	};

	const press = (touch: GestureResponderEvent) => {
		dragsEdge.set(state() === "open" && Math.abs(touch.pageX - width()) <= EDGE_REACH);
	};

	// The group moves the edge natively and reports only the end of a drag, so the shell follows the pointer itself to
	// close the sidebar as soon as it passes the closing width. Back over it in the same drag, the sidebar opens again at
	// its minimum, and from there the group's edge follows the pointer as before.
	const drag = (touch: GestureResponderEvent) => {
		if (!dragsEdge()) return;

		const open = touch.pageX >= SIDEBAR_CLOSING_WIDTH;

		if (open !== (state() === "open")) move(open);
	};

	const release = () => {
		// A sidebar that a drag closed opens again at its minimum.
		if (dragsEdge() && state() !== "open") width.set(SIDEBAR_MINIMUM_WIDTH);

		dragsEdge.set(false);
	};

	const classes = () => shellClasses({ sidebar: state(), sidebarHidden: !takesRoom() });
	const fade = () => ({ transitionDuration: sidebarFadeMilliseconds(state() === "open") });

	return (
		<View
			class={classes().base()}
			onTouchStartCapture={press}
			onTouchMoveCapture={drag}
			onTouchEndCapture={release}
			onTouchCancelCapture={release}
		>
			<ResizablePanelGroup handleClass={classes().handle()} handleAccessibilityLabel={t("sidebar.resize")}>
				<ResizablePanel
					testID="sidebar"
					// The size never follows a drag, because a double click returns to it. The group keeps the dragged width itself,
					// also while the limits leave a closed sidebar no room.
					size={SIDEBAR_WIDTH}
					minSize={minimumWidth()}
					maxSize={maximumWidth()}
					fixed
					onResize={({ size }) => width.set(size)}
					accessibilityElementsHidden={state() !== "open"}
					class={classes().sidebarRegion()}
					style={fade()}
				>
					<View class={classes().sidebarContent()} style={{ minWidth: contentWidth() }}>
						<TitleBar class={classes().sidebarTitleBar()}>
							<Text class={classes().sidebarTitle()}>{properties.sidebarTitle}</Text>
							<IconButton
								icon={panelLeftIcon}
								label={t("sidebar.hide")}
								class={classes().hideSidebar()}
								onPress={() => move(false)}
							/>
						</TitleBar>
						{properties.sidebar}
					</View>
				</ResizablePanel>
				<ResizablePanel class={classes().panelRegion()}>
					<View class={classes().panel()}>
						<View class={classes().panelHeader()}>
							<TitleBar class={classes().panelTitleBar()}>
								<View class={classes().panelHeading()}>
									<View
										disabled={takesRoom()}
										accessibilityElementsHidden={takesRoom()}
										class={classes().showSidebar()}
										style={fade()}
									>
										<IconButton icon={panelLeftIcon} label={t("sidebar.show")} onPress={() => move(true)} />
									</View>
									{properties.panelTitle}
								</View>
							</TitleBar>
						</View>
						{properties.panel}
					</View>
				</ResizablePanel>
			</ResizablePanelGroup>
		</View>
	);
}
