import type { HistorySteps } from "../../../navigation/history";
import type { Side } from "./side";
import type { GestureResponderEvent, JSX } from "nsh";

import { IconButton } from "@jade/components/icon-button";
import { SingleLine } from "@jade/components/single-line";
import { Tooltip } from "@jade/components/tooltip";
import { panelLeftIcon, panelRightIcon } from "@jade/icons";
import { signal, View, windowSize } from "nsh";
import { ResizablePanel, ResizablePanelGroup, TitleBar } from "nsh/base";
import { currentWindow } from "nsh/desktop";
import { t } from "nsh/i18n";

import { commandKeys } from "../../../commands/registry";
import { HistoryButtons } from "../../molecules/history-buttons";
import { historyButtonsRoom } from "../../molecules/history-buttons/measures";
import { PanelHeader } from "../../molecules/panel-header";
import { SIDE_TITLE_BAR_HEIGHT } from "../../molecules/panel-header/measures";
import { shellClasses } from "./classes";
import { createSide, moveSide } from "./side";
import { registerWidthCommands } from "./width-commands";
import {
	HANDLE_WIDTH,
	PANEL_MINIMUM_WIDTH,
	SIDEBAR_MAXIMUM_WIDTH,
	SIDEBAR_MINIMUM_WIDTH,
	SIDEBAR_WIDTH,
	VIEW_PANEL_MINIMUM_WIDTH,
	VIEW_PANEL_WIDTH,
} from "./widths";

/** What the keyboard can be in: a side, or the panel between them. */
export type WindowPart = Side["name"] | "panel";

type ShellProperties = {
	sidebarOpen: boolean;

	/** The person opens or closes the sidebar with its buttons or its edge. Only the buttons have a motion. */
	onSidebarOpenChange: (open: boolean) => void;

	/** The text of the sidebar's title bar, if it has one. */
	sidebarTitle?: string;

	/** Takes the person back and forward through what the window showed. */
	history: HistorySteps;

	/** The screen in the sidebar. */
	sidebar: JSX.Element;

	/** What the panel's title bar holds. */
	panelTitle: JSX.Element;

	/** What stands after the title of the panel, at the end of its title bar. */
	panelActions: JSX.Element;

	/** What stands over the screen in the panel, such as that the host is away. */
	notices: JSX.Element;

	/** The screen in the panel beside the sidebar. */
	panel: JSX.Element;

	/** Whether the view panel holds something, also out of sight. Without it, neither the panel nor its buttons exist. */
	hasViewPanel: boolean;

	/** Whether what is open has something to show in the view panel. Without it, no button shows the panel. */
	canShowViewPanel: boolean;

	viewPanelOpen: boolean;

	/** The person opens or closes the view panel, as with the sidebar. */
	onViewPanelOpenChange: (open: boolean) => void;

	/** The keyboard came to a part of the window. A dialog over the window only borrows it, and tells nothing. */
	onFocusIn: (part: WindowPart) => void;

	/** What the title bar of the view panel holds. */
	viewPanelTitle: JSX.Element;

	/** The screen in the view panel, at the right. */
	viewPanel: JSX.Element;
};

type SideRegionProperties = {
	side: Side;

	/** What its title bar holds before the button that hides it. */
	title: JSX.Element;

	/** The screen in it. */
	children: JSX.Element;

	onHide: () => void;
	onFocusIn: (part: WindowPart) => void;
};

const SIDE_ICONS = { left: panelLeftIcon, right: panelRightIcon };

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
			onFocusIn={() => {
				side.setKeyboard("side");
				properties.onFocusIn(side.name);
			}}
			onFocusOut={() => side.setKeyboard(undefined)}
			accessibilityElementsHidden={side.state() !== "open"}
			class={classes().side()}
			style={side.fade()}
		>
			<View class={classes().sideContent()} style={{ minWidth: side.contentWidth() }}>
				{/* In full screen the window has no title bar to give the row its height. */}
				<TitleBar class={classes().sideTitleBar()} style={{ height: SIDE_TITLE_BAR_HEIGHT }}>
					{properties.title}
					<IconButton
						ref={side.setHideButton}
						icon={SIDE_ICONS[side.edge]}
						label={t(`${side.name}.hide`)}
						keys={commandKeys(`${side.name}.toggle`)}
						tooltipAlign={side.edge === "right" ? "end" : "center"}
						class={classes().hideSide()}
						onPress={properties.onHide}
					/>
				</TitleBar>
				{properties.children}
			</View>
		</ResizablePanel>
	);
}

type SidebarTitleProperties = {
	text?: string;
};

/** The room of the buttons that go back and forward, and the text after them. A tooltip shows it whole when it is cut. */
function SidebarTitle(properties: SidebarTitleProperties) {
	const classes = () => shellClasses();
	const window = currentWindow();
	const isCut = signal(false);

	return (
		<View
			class={classes().sidebarTitle()}
			style={{ marginLeft: historyButtonsRoom(window.titleBar().left) }}
			tooltip={<Tooltip label={properties.text ?? ""} align="start" disabled={!isCut()} />}
		>
			<If when={properties.text}>
				{(text) => (
					<SingleLine text={text()} class={classes().sidebarTitleText()} onCutChange={(cut) => isCut.set(cut)} />
				)}
			</If>
		</View>
	);
}

type ShowSideProperties = {
	side: Side;

	/** Whether there is a side to show. */
	exists: boolean;

	onShow: () => void;
};

/** The button in the title bar of the panel that shows a side, while that is closed. */
function ShowSide(properties: ShowSideProperties) {
	const { side } = properties;
	const classes = () => shellClasses({ edge: side.edge, canShow: properties.exists && !side.takesRoom() });

	return (
		<View
			disabled={side.state() === "open"}
			accessibilityElementsHidden={side.state() === "open"}
			class={classes().showSide()}
			style={side.fade()}
			onFocusIn={() => side.setKeyboard("showButton")}
			onFocusOut={() => side.setKeyboard(undefined)}
		>
			<If when={properties.exists}>
				<IconButton
					ref={side.setShowButton}
					icon={SIDE_ICONS[side.edge]}
					label={t(`${side.name}.show`)}
					keys={commandKeys(`${side.name}.toggle`)}
					tooltipAlign={side.edge === "right" ? "end" : "center"}
					onPress={properties.onShow}
				/>
			</If>
		</View>
	);
}

/**
 * The layout of a desktop window: a sidebar at the left and a view panel at the right, which the person resizes, hides
 * and shows, and the panel between them. It draws all that belongs to the window, such as the title bars, so that a
 * screen also fits a layout where the system draws them.
 */
export function Shell(properties: ShellProperties) {
	const sidebar = createSide({
		name: "sidebar",
		edge: "left",
		firstWidth: SIDEBAR_WIDTH,
		minimumWidth: SIDEBAR_MINIMUM_WIDTH,
		maximumWidth: SIDEBAR_MAXIMUM_WIDTH,
		room: () =>
			windowSize().width -
			2 * HANDLE_WIDTH -
			PANEL_MINIMUM_WIDTH -
			(viewPanel.takesRoom() ? VIEW_PANEL_MINIMUM_WIDTH : 0),
		open: () => properties.sidebarOpen,
		onOpenChange: (open) => properties.onSidebarOpenChange(open),
	});

	const sharedWidth = () => windowSize().width - sidebar.takenWidth() - 2 * HANDLE_WIDTH;

	const viewPanel: Side = createSide({
		name: "viewPanel",
		edge: "right",
		firstWidth: VIEW_PANEL_WIDTH,
		minimumWidth: VIEW_PANEL_MINIMUM_WIDTH,

		// The group stops it where the panel is at its narrowest.
		maximumWidth: Number.MAX_SAFE_INTEGER,
		sharedWidth,
		room: () => sharedWidth() - PANEL_MINIMUM_WIDTH,
		open: () => properties.viewPanelOpen,
		onOpenChange: (open) => properties.onViewPanelOpenChange(open),
	});

	const sides = [sidebar, viewPanel];

	for (const side of sides) registerWidthCommands(side);

	const move = (side: Side, open: boolean) => moveSide(side, open, sides);

	const press = (touch: GestureResponderEvent) => {
		for (const side of sides) side.press(touch);
	};
	const drag = (touch: GestureResponderEvent) => {
		for (const side of sides) side.drag(touch);
	};
	const release = () => {
		for (const side of sides) side.release();
	};

	const rightFrame = () => {
		if (!properties.hasViewPanel) return "window";

		return viewPanel.takesRoom() ? "none" : "handle";
	};
	const classes = () => shellClasses({ leftFrame: !sidebar.takesRoom(), rightFrame: rightFrame() });

	return (
		<View
			class={classes().base()}
			onTouchStartCapture={press}
			onTouchMoveCapture={drag}
			onTouchEndCapture={release}
			onTouchCancelCapture={release}
			onAuxClick={({ button }) => {
				if (button === "back" || button === "forward") properties.history.take(button);
			}}
		>
			<ResizablePanelGroup
				disabled={sidebar.doubleClicked()}
				handleClass={classes().handle()}
				handleThumbClass={shellClasses({ state: sidebar.state() }).handleGrip()}
				handleAccessibilityLabel={t("sidebar.resize")}
			>
				<SideRegion
					side={sidebar}
					onHide={() => move(sidebar, false)}
					onFocusIn={properties.onFocusIn}
					title={<SidebarTitle text={properties.sidebarTitle} />}
				>
					{properties.sidebar}
				</SideRegion>
				<ResizablePanel
					minSize={PANEL_MINIMUM_WIDTH + (properties.hasViewPanel ? HANDLE_WIDTH : 0) + viewPanel.layout().minSize}
				>
					{/* A group names all its handles alike, so each side has a group of its own. */}
					<ResizablePanelGroup
						disabled={viewPanel.doubleClicked()}
						handleClass={classes().handle()}
						handleThumbClass={shellClasses({ state: viewPanel.state() }).handleGrip()}
						handleAccessibilityLabel={t("viewPanel.resize")}
					>
						<ResizablePanel
							minSize={PANEL_MINIMUM_WIDTH}
							class={classes().panelRegion()}
							onFocusIn={() => properties.onFocusIn("panel")}
						>
							<View class={classes().panel()}>
								<PanelHeader>
									<ShowSide side={sidebar} exists onShow={() => move(sidebar, true)} />
									{properties.panelTitle}
									{properties.panelActions}
									<ShowSide
										side={viewPanel}
										exists={properties.canShowViewPanel}
										onShow={() => move(viewPanel, true)}
									/>
								</PanelHeader>
								{properties.notices}
								{properties.panel}
							</View>
						</ResizablePanel>
						<If when={properties.hasViewPanel}>
							<SideRegion
								side={viewPanel}
								onHide={() => move(viewPanel, false)}
								onFocusIn={properties.onFocusIn}
								title={<View class={classes().viewPanelTitle()}>{properties.viewPanelTitle}</View>}
							>
								{properties.viewPanel}
							</SideRegion>
						</If>
					</ResizablePanelGroup>
				</ResizablePanel>
			</ResizablePanelGroup>
			<HistoryButtons steps={properties.history} />
		</View>
	);
}
