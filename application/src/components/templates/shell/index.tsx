import type { JSX } from "nsh";

import { IconButton } from "@jade/components/icon-button";
import { panelLeftIcon } from "@jade/icons";
import { Text, View } from "nsh";
import { ResizablePanel, ResizablePanelGroup, TitleBar } from "nsh/base";
import { t } from "nsh/i18n";

import { shellClasses } from "./classes";
import { createSide } from "./side";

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

// The width the sidebar first opens at, and how far the person can drag it (D-0091).
const SIDEBAR_WIDTH = 260;
const SIDEBAR_MINIMUM_WIDTH = 220;
const SIDEBAR_MAXIMUM_WIDTH = 400;

/**
 * The layout of a desktop window: a sidebar the person resizes, hides and shows, and the panel beside it. It draws all
 * that belongs to the window, such as the title bars, so that a screen also fits a layout where the system draws them.
 */
export function Shell(properties: ShellProperties) {
	const sidebar = createSide({
		edge: "left",
		firstWidth: SIDEBAR_WIDTH,
		minimumWidth: SIDEBAR_MINIMUM_WIDTH,
		maximumWidth: SIDEBAR_MAXIMUM_WIDTH,
		open: () => properties.sidebarOpen,
		onOpenChange: properties.onSidebarOpenChange,
	});

	const classes = () => shellClasses({ sidebar: sidebar.state(), sidebarHidden: !sidebar.takesRoom() });

	return (
		<View
			class={classes().base()}
			onTouchStartCapture={sidebar.press}
			onTouchMoveCapture={sidebar.drag}
			onTouchEndCapture={sidebar.release}
			onTouchCancelCapture={sidebar.release}
		>
			<ResizablePanelGroup handleClass={classes().handle()} handleAccessibilityLabel={t("sidebar.resize")}>
				<ResizablePanel
					testID="sidebar"
					// The size never follows a drag, because a double click returns to it. The group keeps the dragged width itself,
					// also while the limits leave a closed sidebar no room.
					size={SIDEBAR_WIDTH}
					minSize={sidebar.minimumWidth()}
					maxSize={sidebar.maximumWidth()}
					fixed
					onLayout={({ bounds }) => sidebar.measure(bounds.size.width)}
					accessibilityElementsHidden={sidebar.state() !== "open"}
					class={classes().sidebarRegion()}
					style={sidebar.fade()}
				>
					<View class={classes().sidebarContent()} style={{ minWidth: sidebar.contentWidth() }}>
						<TitleBar class={classes().sidebarTitleBar()}>
							<Text class={classes().sidebarTitle()}>{properties.sidebarTitle}</Text>
							<IconButton
								icon={panelLeftIcon}
								label={t("sidebar.hide")}
								class={classes().hideSidebar()}
								onPress={() => sidebar.move(false)}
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
										disabled={sidebar.takesRoom()}
										accessibilityElementsHidden={sidebar.takesRoom()}
										class={classes().showSidebar()}
										style={sidebar.fade()}
									>
										<IconButton icon={panelLeftIcon} label={t("sidebar.show")} onPress={() => sidebar.move(true)} />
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
