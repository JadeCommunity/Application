import type { Accessor, HeaderItem, JSX } from "nsh";
import type { ColumnVisibility, NavStackState } from "nsh/base";

import { IconButton } from "@jade/components/icon-button";
import { layersIcon } from "@jade/icons";
import { computed, horizontalSizeClass, safeAreaInsets, signal, View } from "nsh";
import { createNavStack, NavPage, NavStack, SplitView } from "nsh/base";
import { t } from "nsh/i18n";
import { BackHandler } from "nsh/mobile";

import { ListBar } from "../../atoms/list-bar";
import { HAS_SYSTEM_BUTTONS } from "../../header-items";
import { looksSame } from "../../same-look";
import { phoneShellClasses } from "./classes";

/**
 * What stands in a header beside its title, in points: the way back, two buttons, and the space around all of them. The system
 * keeps that room for them, and does not tell our title how wide it can be.
 */
const AROUND_TITLE = 205;

/** A page of the panel, by what it shows. */
export type PanelPage = "opened" | "images";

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

	/**
	 * What shows in the place of that title for a session, and opens a menu. It gets the widest that it can be, in points.
	 * Where it draws nothing the title of the system shows.
	 */
	panelTitleMenu: (room: Accessor<number>) => JSX.Element;

	/** What stands at the end of that header: the buttons of the system on iOS, and views elsewhere. */
	panelItems: HeaderItem[];
	panelActions: JSX.Element;

	/** What stands over what is open, such as that the host is away, and whether anything does. */
	notices: JSX.Element;
	hasNotices: boolean;

	/** The screen of what is open. */
	panel: JSX.Element;

	/** The pages of the panel: what is open, and the images over it while they show. */
	panelPages: NavStackState<PanelPage>;
	onPanelPagesChange: (pages: readonly PanelPage[]) => void;

	/** The page of the images. */
	images: JSX.Element;

	/** Whether what is open has something to show in the view panel. */
	canShowViewPanel: boolean;

	viewPanelOpen: boolean;
	onViewPanelOpenChange: (open: boolean) => void;

	/** The sheet with the views, over all of it. */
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
	const classes = () => phoneShellClasses({ hasNotices: properties.hasNotices });

	const insets = safeAreaInsets();
	const panelWidth = signal(0);
	const titleRoom = computed(() => Math.max(0, panelWidth() - insets().left - insets().right - AROUND_TITLE));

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
		const isOnPanel = properties.panelInFront && properties.panelPages.routes().length === 1;
		const leavesPanel = isCompact() && isOnPanel && !properties.viewPanelOpen;

		if (leavesPanel) properties.onPanelInFrontChange(false);

		return leavesPanel;
	});

	const listItems = computed(
		(): HeaderItem[] => [
			{
				key: "newSession",
				systemItem: "add",
				label: t("sessionList.newSession"),
				disabled: !properties.canStartSession,
				onPress: () => properties.onNewSession(),
			},
		],
		{ equals: looksSame },
	);

	const panelItems = computed(() => properties.panelItems, { equals: looksSame });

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
								headerTransparent={HAS_SYSTEM_BUTTONS}
								ios={{ headerRightItems: listItems() }}
							>
								<View class={classes().list()}>
									{properties.sidebar}
									<If when={HAS_SYSTEM_BUTTONS}>
										<ListBar
											search={properties.search}
											placeholder={t("sessionList.search.placeholder")}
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
					<NavStack state={properties.panelPages} onChange={({ routes }) => properties.onPanelPagesChange(routes)}>
						{(page) =>
							page === "images" ? (
								properties.images
							) : (
								<NavPage
									title={properties.panelName}
									headerTitle={properties.panelTitleMenu(titleRoom)}
									headerTransparent
									hidesBottomBarWhenPushed
									ios={{ headerRightItems: panelItems() }}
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
									<View class={classes().panel()} onLayout={({ bounds }) => panelWidth.set(bounds.size.width)}>
										<View class={classes().notices()}>{properties.notices}</View>
										{properties.panel}
									</View>
								</NavPage>
							)
						}
					</NavStack>
				}
			/>
			{properties.viewPanel}
		</>
	);
}
