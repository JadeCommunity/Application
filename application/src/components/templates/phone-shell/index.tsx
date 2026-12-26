import type { HeaderItem, JSX } from "nsh";
import type { ColumnVisibility } from "nsh/base";

import { IconButton } from "@jade/components/icon-button";
import { layersIcon, xIcon } from "@jade/icons";
import { horizontalSizeClass, View } from "nsh";
import { createNavStack, NavPage, NavStack, SplitView } from "nsh/base";
import { t } from "nsh/i18n";
import { BackHandler } from "nsh/mobile";

import { LastingDialog } from "../../atoms/lasting-dialog";
import { ListBar } from "../../atoms/list-bar";
import { closeItem, HAS_SYSTEM_BUTTONS } from "../../header-items";
import { phoneShellClasses } from "./classes";

type PhoneShellProperties = {
	/** Whether the list shows beside the panel, where both have room, as on a tablet. */
	sidebarOpen: boolean;
	onSidebarOpenChange: (open: boolean) => void;

	/** Whether the panel is in front of the list, where only one of both has room. */
	panelInFront: boolean;
	onPanelInFrontChange: (inFront: boolean) => void;

	/** The title over the list. Without one it is that of the application. */
	sidebarTitle?: string;

	/** The screen of the list, and what its bars have on iOS. Elsewhere the screen has that itself. */
	sidebar: JSX.Element;
	canStartSession: boolean;
	onNewSession: () => void;
	search: string;
	onSearch: (text: string) => void;
	onOpenSettings: () => void;

	/** The title over the panel. */
	panelName: string;

	/** What stands at the end of that header: the buttons of the system on iOS, and views elsewhere. */
	panelItems: HeaderItem[];
	panelActions: JSX.Element;

	/** What stands over what is open, such as that the host is away, and whether anything does. */
	notices: JSX.Element;
	hasNotices: boolean;

	/** The screen of what is open. */
	panel: JSX.Element;

	/** Whether what is open has something to show in the view panel. */
	canShowViewPanel: boolean;

	viewPanelOpen: boolean;
	onViewPanelOpenChange: (open: boolean) => void;

	/** The title over the view panel. */
	viewPanelName: string;

	/** The screen in the view panel. */
	viewPanel: JSX.Element;
};

/**
 * The layout of a phone and of a tablet (D-0124): the list and what is open are two columns of the system, which shows one
 * after the other where they have no room, and the view panel is a sheet of it. The system draws the headers, the way back
 * and the swipe from the edge. A header has no color of ours, because that would hide its glass, so a screen begins at the
 * top of its page and keeps its content clear of the header by itself. So it does with the lower edge and the keyboard.
 */
export function PhoneShell(properties: PhoneShellProperties) {
	const listStack = createNavStack(["list"]);
	const panelStack = createNavStack(["panel"]);
	const classes = () => phoneShellClasses({ hasNotices: properties.hasNotices });

	const isCompact = () => horizontalSizeClass() === "compact";

	const columns = (): ColumnVisibility => {
		const showsList = isCompact() ? !properties.panelInFront : properties.sidebarOpen;

		return showsList ? "all" : "detailOnly";
	};

	const changeColumns = (shown: ColumnVisibility) => {
		const showsList = shown !== "detailOnly";

		if (isCompact()) return properties.onPanelInFrontChange(!showsList);

		properties.onSidebarOpenChange(showsList);
	};

	// iOS goes back from one column to the other by itself. The back of Android ends the application there.
	BackHandler.on("press", () => {
		const leavesPanel = isCompact() && properties.panelInFront;

		if (leavesPanel) properties.onPanelInFrontChange(false);

		return leavesPanel;
	});

	const listItems = (): HeaderItem[] => [
		{
			key: "newSession",
			systemItem: "add",
			label: t("sessionList.newSession"),
			disabled: !properties.canStartSession,
			onPress: properties.onNewSession,
		},
	];

	return (
		<>
			<SplitView
				testID="phoneShell"
				class={classes().base()}
				columnVisibility={columns()}
				onColumnVisibilityChange={({ columnVisibility }) => changeColumns(columnVisibility)}
				sidebar={
					<NavStack state={listStack}>
						{() => (
							<NavPage
								title={properties.sidebarTitle ?? t("window.title")}
								headerLargeTitle
								ios={{ headerRightItems: listItems() }}
							>
								<View class={classes().list()}>
									{properties.sidebar}
									<If when={HAS_SYSTEM_BUTTONS}>
										<ListBar
											search={properties.search}
											onSearch={properties.onSearch}
											onOpenSettings={properties.onOpenSettings}
										/>
									</If>
								</View>
							</NavPage>
						)}
					</NavStack>
				}
				detail={
					<NavStack state={panelStack}>
						{() => (
							<NavPage
								title={properties.panelName}
								headerTransparent
								hidesBottomBarWhenPushed
								ios={{ headerRightItems: properties.panelItems }}
								headerRight={
									HAS_SYSTEM_BUTTONS ? undefined : (
										<View class={classes().actions()}>
											{properties.panelActions}
											<If when={properties.canShowViewPanel}>
												<IconButton
													icon={layersIcon}
													label={t("viewPanel.show")}
													onPress={() => properties.onViewPanelOpenChange(true)}
												/>
											</If>
										</View>
									)
								}
							>
								<View class={classes().panel()}>
									<View class={classes().notices()}>{properties.notices}</View>
									{properties.panel}
								</View>
							</NavPage>
						)}
					</NavStack>
				}
			/>
			<ViewPanelSheet
				title={properties.viewPanelName}
				open={properties.viewPanelOpen}
				onClose={() => properties.onViewPanelOpenChange(false)}
			>
				{properties.viewPanel}
			</ViewPanelSheet>
		</>
	);
}

type ViewPanelSheetProperties = {
	title: string;
	open: boolean;
	onClose: () => void;
	children: JSX.Element;
};

/** The view panel as a sheet of the system over the conversation. */
function ViewPanelSheet(properties: ViewPanelSheetProperties) {
	const stack = createNavStack(["views"]);
	const classes = () => phoneShellClasses();

	return (
		<LastingDialog
			open={properties.open}
			animation="slide"
			presentation="pageSheet"
			grabber
			accessibilityLabel={properties.title}
			class={classes().base()}
			onOpenChange={({ open }) => {
				if (!open) properties.onClose();
			}}
		>
			<NavStack state={stack} class={classes().base()}>
				{() => (
					<NavPage
						title={properties.title}
						headerTransparent
						ios={{ headerRightItems: [closeItem(t("viewPanel.hide"), properties.onClose)] }}
						headerRight={
							HAS_SYSTEM_BUTTONS ? undefined : (
								<IconButton icon={xIcon} label={t("viewPanel.hide")} onPress={properties.onClose} />
							)
						}
					>
						<View class={classes().views()}>{properties.children}</View>
					</NavPage>
				)}
			</NavStack>
		</LastingDialog>
	);
}
