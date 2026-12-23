import type { Side } from "./side";
import type { JSX } from "nsh";

import { IconButton } from "@jade/components/icon-button";
import { panelLeftIcon } from "@jade/icons";
import { Text, View } from "nsh";
import { ResizablePanel, ResizablePanelGroup, TitleBar } from "nsh/base";
import { t } from "nsh/i18n";

import { shellClasses } from "./classes";
import { createSide, moveSide } from "./side";
import { SIDEBAR_MAXIMUM_WIDTH, SIDEBAR_MINIMUM_WIDTH, SIDEBAR_WIDTH } from "./widths";

type ShellProperties = {
	sidebarOpen: boolean;

	/** The person opens or closes the sidebar with its buttons or its edge. Only the buttons have a motion. */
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

type SideRegionProperties = {
	side: Side;

	/** What its title bar holds before the button that hides it. */
	title: JSX.Element;

	/** The screen in it. */
	children: JSX.Element;

	onHide: () => void;
};

/** A side of the window, as a panel of the group that resizes it. */
function SideRegion(properties: SideRegionProperties) {
	const { side } = properties;
	const classes = () => shellClasses({ edge: side.edge, state: side.state() });

	return (
		<ResizablePanel
			testID={side.name}
			size={side.layout().size}
			minSize={side.layout().minSize}
			maxSize={side.layout().maxSize}
			onResize={({ size }) => side.resize(size)}
			onLayout={({ bounds }) => side.measure(bounds.size.width)}
			onFocusIn={() => side.setKeyboard("side")}
			onFocusOut={() => side.setKeyboard(undefined)}
			accessibilityElementsHidden={side.state() !== "open"}
			class={classes().side()}
			style={side.fade()}
		>
			<View class={classes().sideContent()} style={{ minWidth: side.contentWidth() }}>
				<TitleBar class={classes().sideTitleBar()}>
					{properties.title}
					<IconButton
						ref={side.setHideButton}
						icon={panelLeftIcon}
						label={t("sidebar.hide")}
						class={classes().hideSide()}
						onPress={properties.onHide}
					/>
				</TitleBar>
				{properties.children}
			</View>
		</ResizablePanel>
	);
}

type ShowSideProperties = {
	side: Side;

	onShow: () => void;
};

/** The button in the title bar of the panel that shows a side, while that is closed. */
function ShowSide(properties: ShowSideProperties) {
	const { side } = properties;
	const classes = () => shellClasses({ edge: side.edge, canShow: !side.takesRoom() });

	return (
		<View
			disabled={side.state() === "open"}
			accessibilityElementsHidden={side.state() === "open"}
			class={classes().showSide()}
			style={side.fade()}
			onFocusIn={() => side.setKeyboard("showButton")}
			onFocusOut={() => side.setKeyboard(undefined)}
		>
			<IconButton ref={side.setShowButton} icon={panelLeftIcon} label={t("sidebar.show")} onPress={properties.onShow} />
		</View>
	);
}

/**
 * The layout of a desktop window: a sidebar the person resizes, hides and shows, and the panel beside it. It draws all
 * that belongs to the window, such as the title bars, so that a screen also fits a layout where the system draws them.
 */
export function Shell(properties: ShellProperties) {
	const sidebar = createSide({
		name: "sidebar",
		edge: "left",
		firstWidth: SIDEBAR_WIDTH,
		minimumWidth: SIDEBAR_MINIMUM_WIDTH,
		maximumWidth: SIDEBAR_MAXIMUM_WIDTH,
		open: () => properties.sidebarOpen,
		onOpenChange: (open) => properties.onSidebarOpenChange(open),
	});

	const move = (open: boolean) => moveSide(sidebar, open, [sidebar]);
	const classes = () => shellClasses({ leftFrame: !sidebar.takesRoom() });

	return (
		<View
			class={classes().base()}
			onTouchStartCapture={sidebar.press}
			onTouchMoveCapture={sidebar.drag}
			onTouchEndCapture={sidebar.release}
			onTouchCancelCapture={sidebar.release}
		>
			<ResizablePanelGroup
				handleClass={classes().handle()}
				handleThumbClass={shellClasses({ state: sidebar.state() }).handleGrip()}
				handleAccessibilityLabel={t("sidebar.resize")}
			>
				<SideRegion
					side={sidebar}
					onHide={() => move(false)}
					title={<Text class={classes().sidebarTitle()}>{properties.sidebarTitle}</Text>}
				>
					{properties.sidebar}
				</SideRegion>
				<ResizablePanel class={classes().panelRegion()}>
					<View class={classes().panel()}>
						<View class={classes().panelHeader()}>
							<TitleBar class={classes().panelTitleBar()}>
								<View class={classes().panelHeading()}>
									<ShowSide side={sidebar} onShow={() => move(true)} />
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
